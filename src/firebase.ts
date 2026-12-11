import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { ExamConfig, GeneratedExamPaper, SavedTestRecord } from './types/exam';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const ensuredProfileUids = new Set<string>();
const writeQueueByTestId = new Map<string, Promise<void>>();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  ensuredProfileUids.clear();
  await signOut(auth);
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function clampStr(val: string | null | undefined, max: number, fallback = ''): string {
  const trimmed = typeof val === 'string' ? val.trim() : '';
  const raw = trimmed.length > 0 ? trimmed : fallback.trim();
  return raw.length > max ? raw.slice(0, max) : raw;
}

export function sanitizeTestId(rawId: string | null | undefined): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 128);
  return cleaned || `test-${Date.now()}`;
}

export function getReadableFirestoreError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) {
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied while saving to cloud. Please sign out and sign in with Google again.';
      }
      if (parsed.error.includes('Quota exceeded') || parsed.error.includes('resource-exhausted')) {
        return 'Daily database quota reached. Please try again later.';
      }
      if (parsed.error.includes('offline') || parsed.error.includes('unavailable')) {
        return 'Cannot reach cloud database right now. Check your internet connection and retry.';
      }
      return parsed.error;
    }
  } catch {
    // Non-JSON error message
  }
  return raw || fallback;
}

export async function ensureUserProfile(user: User, force = false): Promise<void> {
  if (!force && ensuredProfileUids.has(user.uid)) {
    return;
  }
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampStr(user.displayName || user.email?.split('@')[0], 120, 'Teacher');
  const email = clampStr(user.email, 200, 'user@example.com');
  const photoURL = clampStr(user.photoURL, 500, '');

  const payloadBase: Record<string, unknown> = {
    uid: user.uid,
    displayName,
    email,
    updatedAt: serverTimestamp(),
  };
  if (photoURL) {
    payloadBase.photoURL = photoURL;
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      };
      if (photoURL) {
        updatePayload.photoURL = photoURL;
      }
      await updateDoc(ref, updatePayload);
    }
    ensuredProfileUids.add(user.uid);
  } catch (error) {
    ensuredProfileUids.delete(user.uid);
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserTests(uid: string): Promise<SavedTestRecord[]> {
  const path = `users/${uid}/tests`;
  try {
    const q = query(
      collection(db, 'users', uid, 'tests'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const records: SavedTestRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        savedAt: String(d.savedAt || new Date().toISOString()),
        updatedAt: String(d.updatedAt || d.savedAt || new Date().toISOString()),
        title: String(d.title || 'Untitled Test'),
        subject: String(d.subject || ''),
        grade: String(d.grade || ''),
        totalMarks: Number(d.totalMarks || 0),
        questionCount: Number(d.questionCount || 0),
        config: d.config as ExamConfig,
        paper: d.paper as GeneratedExamPaper,
      };
    });

    records.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function performSaveTestToFirestore(
  user: User,
  record: SavedTestRecord
): Promise<void> {
  await ensureUserProfile(user);
  const safeId = sanitizeTestId(record.id);
  const path = `users/${user.uid}/tests/${safeId}`;
  const ref = doc(db, 'users', user.uid, 'tests', safeId);

  const title = clampStr(record.title, 200, 'Untitled Test');
  const subject = clampStr(record.subject, 120, '');
  const grade = clampStr(record.grade, 120, '');
  const savedAt = clampStr(record.savedAt, 64, new Date().toISOString());
  const updatedAt = clampStr(record.updatedAt, 64, new Date().toISOString());
  const cleanConfig = stripUndefinedDeep(record.config);
  const cleanPaper = stripUndefinedDeep(record.paper);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ownerId: user.uid,
        title,
        subject,
        grade,
        totalMarks: Math.max(1, Math.min(1000, Number(record.totalMarks) || 1)),
        questionCount: Math.max(0, Math.min(500, Number(record.questionCount) || 0)),
        savedAt,
        updatedAt,
        config: cleanConfig,
        paper: cleanPaper,
        createdAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        subject,
        grade,
        totalMarks: Math.max(1, Math.min(1000, Number(record.totalMarks) || 1)),
        questionCount: Math.max(0, Math.min(500, Number(record.questionCount) || 0)),
        updatedAt,
        config: cleanConfig,
        paper: cleanPaper,
        serverUpdatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveTestToFirestore(
  user: User,
  record: SavedTestRecord
): Promise<void> {
  const safeId = sanitizeTestId(record.id);
  const queueKey = `${user.uid}:${safeId}`;
  const previous = writeQueueByTestId.get(queueKey) || Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => performSaveTestToFirestore(user, record));

  writeQueueByTestId.set(queueKey, next);
  try {
    await next;
  } finally {
    if (writeQueueByTestId.get(queueKey) === next) {
      writeQueueByTestId.delete(queueKey);
    }
  }
}

export async function deleteTestFromFirestore(
  uid: string,
  testId: string
): Promise<void> {
  const safeId = sanitizeTestId(testId);
  const path = `users/${uid}/tests/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tests', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
