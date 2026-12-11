import React, { useEffect, useRef, useState } from 'react';
import { Loader2, LogOut, RotateCcw } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type {
  CheckedPaperReport,
  CheckingStrictness,
  ExamConfig,
  GeneratedExamPaper,
  GeneratedMcqQuiz,
  McqQuizConfig,
  PaperLanguage,
  SavedTestRecord,
  UploadedImage,
} from './types/exam';
import { BLUEPRINT_PRESETS, DEFAULT_EXAM_CONFIG } from './data/presets';
import { SourceUploader } from './components/SourceUploader';
import { BlueprintBuilder } from './components/BlueprintBuilder';
import { PaperSettingsPanel } from './components/PaperSettingsPanel';
import { QuestionEditor } from './components/QuestionEditor';
import { PaperPreview } from './components/PaperPreview';
import { PaperCheckerPanel } from './components/PaperCheckerPanel';
import { CheckedReportPreview } from './components/CheckedReportPreview';
import { MyTestsPanel } from './components/MyTestsPanel';
import { McqQuizPanel } from './components/McqQuizPanel';
import { McqQuizStage } from './components/McqQuizStage';
import { GoogleAuthModal } from './components/GoogleAuthModal';
import {
  auth,
  deleteTestFromFirestore,
  ensureUserProfile,
  fetchUserTests,
  getReadableFirestoreError,
  sanitizeTestId,
  saveTestToFirestore,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  exportCheckedReportToPdf,
  exportExamToPdf,
  exportMcqQuizToPdf,
} from './utils/pdfExport';
import { computeMcqQuizSummary, getWrongMcqQuestions } from './utils/quizScoring';

type StudioTab =
  | 'sources'
  | 'blueprint'
  | 'settings'
  | 'questions'
  | 'mcq-quiz'
  | 'my-tests'
  | 'checker';

const CONFIG_STORAGE_KEY = 'parikshapress_config_v1';
const SAVED_TESTS_STORAGE_KEY = 'parikshapress_saved_tests_v1';

function countPaperQuestions(p: GeneratedExamPaper): number {
  return p.sections.reduce((sum, s) => sum + s.questions.length, 0);
}

function loadSavedTests(): SavedTestRecord[] {
  try {
    const raw = localStorage.getItem(SAVED_TESTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedTestRecord[]) : [];
  } catch {
    return [];
  }
}

function loadSavedConfig(): ExamConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_EXAM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ExamConfig>;
    return {
      ...DEFAULT_EXAM_CONFIG,
      ...parsed,
      header: {
        ...DEFAULT_EXAM_CONFIG.header,
        ...(parsed.header || {}),
      },
      layout: {
        ...DEFAULT_EXAM_CONFIG.layout,
        ...(parsed.layout || {}),
      },
      sections:
        Array.isArray(parsed.sections) && parsed.sections.length > 0
          ? parsed.sections
          : DEFAULT_EXAM_CONFIG.sections,
    };
  } catch {
    return DEFAULT_EXAM_CONFIG;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('sources');
  const [mobilePane, setMobilePane] = useState<'studio' | 'preview'>('studio');
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [config, setConfig] = useState<ExamConfig>(loadSavedConfig);
  const [paper, setPaper] = useState<GeneratedExamPaper | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [regeneratingQuestionId, setRegeneratingQuestionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authActionPrompt, setAuthActionPrompt] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const pendingActionRef = useRef<(() => void) | null>(null);

  const [savedTests, setSavedTests] = useState<SavedTestRecord[]>([]);
  const [activeSavedTestId, setActiveSavedTestId] = useState<string | null>(null);
  const [isLoadingTests, setIsLoadingTests] = useState(false);
  const [isSavingTest, setIsSavingTest] = useState(false);
  const [testsSyncError, setTestsSyncError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const editSaveTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  // Solved Paper Checker state
  const [solvedImages, setSolvedImages] = useState<UploadedImage[]>([]);
  const [referenceImages, setReferenceImages] = useState<UploadedImage[]>([]);
  const [useSavedTestForCheck, setUseSavedTestForCheck] = useState(true);
  const [selectedCheckTestId, setSelectedCheckTestId] = useState<string | null>(null);
  const [checkStudentName, setCheckStudentName] = useState('');
  const [checkStrictness, setCheckStrictness] = useState<CheckingStrictness>('Balanced');
  const [checkLanguage, setCheckLanguage] = useState<PaperLanguage>('English');
  const [checkMaxMarks, setCheckMaxMarks] = useState<number>(30);
  const [checkTeacherNote, setCheckTeacherNote] = useState('');
  const [checkedReport, setCheckedReport] = useState<CheckedPaperReport | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  // Interactive MCQ Quiz state
  const [quizConfig, setQuizConfig] = useState<McqQuizConfig>(() => ({
    title: 'Practice MCQ Quiz',
    subject: config.header.subject || '',
    questionCount: 10,
    marksPerQuestion: 1,
    negativeMarks: 0,
    difficulty: config.difficulty,
    language: config.language,
    topicFocus: '',
  }));
  const [mcqQuiz, setMcqQuiz] = useState<GeneratedMcqQuiz | null>(null);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [showQuizResultPanel, setShowQuizResultPanel] = useState(false);
  const quizResultRef = useRef<HTMLDivElement | null>(null);

  const showSaveFeedback = (msg: string) => {
    setSaveFeedback(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
      feedbackTimerRef.current = null;
    }, 3500);
  };

  const syncUserTests = async (firebaseUser: User) => {
    setIsLoadingTests(true);
    setTestsSyncError(null);
    try {
      await ensureUserProfile(firebaseUser);
      let cloudTests = await fetchUserTests(firebaseUser.uid);

      // One-time migration of any locally saved tests when user first signs in
      if (cloudTests.length === 0) {
        const localTests = loadSavedTests();
        if (localTests.length > 0) {
          const results = await Promise.allSettled(
            localTests.slice(0, 20).map((t, idx) =>
              saveTestToFirestore(firebaseUser, {
                ...t,
                id: sanitizeTestId(t.id || `test-migrated-${idx}-${Date.now()}`),
                savedAt: t.savedAt || new Date().toISOString(),
                updatedAt: t.updatedAt || t.savedAt || new Date().toISOString(),
                title: t.title?.trim() || 'Untitled Test',
                totalMarks: Math.max(1, Number(t.totalMarks) || 1),
                questionCount: Math.max(0, Number(t.questionCount) || 0),
              })
            )
          );
          if (results.some((r) => r.status === 'fulfilled')) {
            try {
              localStorage.removeItem(SAVED_TESTS_STORAGE_KEY);
            } catch {
              // Ignore storage cleanup error
            }
          }
          cloudTests = await fetchUserTests(firebaseUser.uid);
        }
      }

      setSavedTests(cloudTests);
      setSelectedCheckTestId((prev) => prev || cloudTests[0]?.id || null);
    } catch (err) {
      console.error('Failed to sync user tests:', err);
      setTestsSyncError(
        getReadableFirestoreError(err, 'Could not load your saved tests from the cloud.')
      );
    } finally {
      setIsLoadingTests(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        if (editSaveTimerRef.current !== null) {
          window.clearTimeout(editSaveTimerRef.current);
          editSaveTimerRef.current = null;
        }
        setSavedTests([]);
        setActiveSavedTestId(null);
        setSelectedCheckTestId(null);
        setTestsSyncError(null);
        setSaveFeedback(null);
        setAuthActionPrompt(null);
        setShowAuthModal(true);
        return;
      }

      setShowAuthModal(false);
      setAuthActionPrompt(null);
      setAuthError(null);

      await syncUserTests(firebaseUser);

      if (pendingActionRef.current) {
        const fn = pendingActionRef.current;
        pendingActionRef.current = null;
        fn();
      }
    });

    return () => {
      unsubscribe();
      if (editSaveTimerRef.current !== null) {
        window.clearTimeout(editSaveTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const requireAuth = (promptText: string, action?: () => void): boolean => {
    if (user) {
      action?.();
      return true;
    }
    pendingActionRef.current = action || null;
    setAuthActionPrompt(promptText);
    setAuthError(null);
    setShowAuthModal(true);
    return false;
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed. Please try again to continue.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setAuthError('Could not complete Google Sign-In. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setPaper(null);
    setCheckedReport(null);
    setMcqQuiz(null);
    setMcqAnswers({});
    setShowQuizResultPanel(false);
    setShowAuthModal(true);
  };

  const interceptUnauthenticatedInteraction = (
    e: React.SyntheticEvent,
    promptText = 'Please sign in with Google first before performing any action.'
  ) => {
    if (user) return;
    e.preventDefault();
    e.stopPropagation();
    requireAuth(promptText);
  };

  const configuredTotal = config.sections.reduce(
    (sum, s) => sum + s.attemptCount * s.marksPerQuestion,
    0
  );
  const totalQuestions = config.sections.reduce(
    (sum, s) => sum + s.questionCount,
    0
  );

  const handleApplyPreset = (presetId: string) => {
    const preset = BLUEPRINT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setConfig((prev) => ({
      ...prev,
      targetTotalMarks: preset.totalMarks,
      header: {
        ...prev.header,
        duration: preset.duration,
      },
      sections: preset.sections.map((s, idx) => ({
        ...s,
        id: `sec-${Date.now()}-${idx + 1}`,
      })),
    }));
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_EXAM_CONFIG);
    setErrorMsg(null);
  };

  const handleGeneratePaper = async () => {
    if (!user) {
      requireAuth('Please sign in with Google to generate a test paper.');
      return;
    }

    if (images.length === 0 && !config.topicFocus.trim()) {
      setActiveTab('sources');
      setErrorMsg(
        'Please upload at least one study material photo or write a topic focus note first.'
      );
      return;
    }

    setErrorMsg(null);
    setIsGenerating(true);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/generate-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          images: images.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            base64: img.base64,
            note: img.note,
          })),
          config,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate test paper.');
      }

      const generated = data as GeneratedExamPaper;
      const now = new Date().toISOString();
      const newRecord: SavedTestRecord = {
        id: `test-${Date.now()}`,
        savedAt: now,
        updatedAt: now,
        title: config.header.examTitle || 'Untitled Test',
        subject: config.header.subject || '',
        grade: config.header.grade || '',
        totalMarks: generated.totalMarks,
        questionCount: countPaperQuestions(generated),
        config: JSON.parse(JSON.stringify(config)) as ExamConfig,
        paper: generated,
      };

      setPaper(generated);
      setSavedTests((prev) => [newRecord, ...prev]);
      setActiveSavedTestId(newRecord.id);
      setSelectedCheckTestId(newRecord.id);
      setActiveTab('questions');
      setMobilePane('preview');

      setIsSavingTest(true);
      setTestsSyncError(null);
      try {
        await saveTestToFirestore(user, newRecord);
        showSaveFeedback('Test generated and saved to My Tests.');
      } catch (saveErr) {
        const readable = getReadableFirestoreError(
          saveErr,
          'Test was generated, but could not be saved to My Tests.'
        );
        setTestsSyncError(readable);
        setErrorMsg(`Generated paper ready, but cloud save failed: ${readable}`);
      } finally {
        setIsSavingTest(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while generating.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePaperEdit = (nextPaper: GeneratedExamPaper) => {
    setPaper(nextPaper);
    if (activeSavedTestId && user) {
      const now = new Date().toISOString();
      const existing = savedTests.find((item) => item.id === activeSavedTestId);
      if (existing) {
        const updatedRecord: SavedTestRecord = {
          ...existing,
          updatedAt: now,
          title: config.header.examTitle?.trim() || existing.title || 'Untitled Test',
          subject: config.header.subject,
          grade: config.header.grade,
          totalMarks: nextPaper.totalMarks,
          questionCount: countPaperQuestions(nextPaper),
          config: JSON.parse(JSON.stringify(config)) as ExamConfig,
          paper: JSON.parse(JSON.stringify(nextPaper)) as GeneratedExamPaper,
        };
        setSavedTests((prev) =>
          prev.map((item) => (item.id === activeSavedTestId ? updatedRecord : item))
        );

        if (editSaveTimerRef.current !== null) {
          window.clearTimeout(editSaveTimerRef.current);
        }
        const currentUser = user;
        editSaveTimerRef.current = window.setTimeout(() => {
          editSaveTimerRef.current = null;
          setIsSavingTest(true);
          saveTestToFirestore(currentUser, updatedRecord)
            .then(() => {
              setTestsSyncError(null);
            })
            .catch((err) => {
              const readable = getReadableFirestoreError(
                err,
                'Could not save your edits to My Tests.'
              );
              setTestsSyncError(readable);
              setErrorMsg(readable);
            })
            .finally(() => {
              setIsSavingTest(false);
            });
        }, 900);
      }
    }
  };

  const handleSaveCurrentCopy = async () => {
    if (!user) {
      requireAuth('Please sign in with Google to save tests.');
      return;
    }
    if (!paper) return;
    const now = new Date().toISOString();
    const copy: SavedTestRecord = {
      id: `test-${Date.now()}`,
      savedAt: now,
      updatedAt: now,
      title: `${config.header.examTitle?.trim() || 'Untitled Test'} (Copy)`,
      subject: config.header.subject || '',
      grade: config.header.grade || '',
      totalMarks: paper.totalMarks,
      questionCount: countPaperQuestions(paper),
      config: JSON.parse(JSON.stringify(config)) as ExamConfig,
      paper: JSON.parse(JSON.stringify(paper)) as GeneratedExamPaper,
    };
    setSavedTests((prev) => [copy, ...prev]);
    setActiveSavedTestId(copy.id);
    setSelectedCheckTestId(copy.id);
    setIsSavingTest(true);
    setTestsSyncError(null);
    try {
      await saveTestToFirestore(user, copy);
      showSaveFeedback('Copy saved to My Tests.');
    } catch (err) {
      const readable = getReadableFirestoreError(err, 'Could not save test copy to My Tests.');
      setTestsSyncError(readable);
      setErrorMsg(readable);
    } finally {
      setIsSavingTest(false);
    }
  };

  const handleLoadSavedTest = (record: SavedTestRecord) => {
    if (!requireAuth('Please sign in with Google to open saved tests.')) return;
    setConfig(JSON.parse(JSON.stringify(record.config)) as ExamConfig);
    setPaper(JSON.parse(JSON.stringify(record.paper)) as GeneratedExamPaper);
    setActiveSavedTestId(record.id);
    setActiveTab('questions');
    setErrorMsg(null);
  };

  const handleCheckWithSavedTest = (record: SavedTestRecord) => {
    if (!requireAuth('Please sign in with Google to check solved sheets.')) return;
    setSelectedCheckTestId(record.id);
    setUseSavedTestForCheck(true);
    setActiveTab('checker');
    setErrorMsg(null);
  };

  const handleDeleteSavedTest = async (id: string) => {
    if (!user) {
      requireAuth('Please sign in with Google to manage saved tests.');
      return;
    }
    if (activeSavedTestId === id && editSaveTimerRef.current !== null) {
      window.clearTimeout(editSaveTimerRef.current);
      editSaveTimerRef.current = null;
    }
    const previousTests = savedTests;
    setSavedTests((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (selectedCheckTestId === id) {
        setSelectedCheckTestId(next[0]?.id || null);
      }
      if (activeSavedTestId === id) {
        setActiveSavedTestId(null);
      }
      return next;
    });
    try {
      await deleteTestFromFirestore(user.uid, id);
      setTestsSyncError(null);
    } catch (err) {
      setSavedTests(previousTests);
      const readable = getReadableFirestoreError(err, 'Could not delete test from cloud.');
      setTestsSyncError(readable);
      setErrorMsg(readable);
    }
  };

  const handleRegenerateQuestion = async (
    sectionId: string,
    questionId: string,
    instruction?: string
  ) => {
    if (!user) {
      requireAuth('Please sign in with Google to replace questions.');
      return;
    }
    if (!paper) return;
    const section = paper.sections.find((s) => s.id === sectionId);
    const blueprintSection = config.sections.find((s) => s.id === sectionId);
    const question = section?.questions.find((q) => q.id === questionId);
    if (!section || !question) return;

    setErrorMsg(null);
    setRegeneratingQuestionId(questionId);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/regenerate-question', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          images: images.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            base64: img.base64,
            note: img.note,
          })),
          config: {
            language: config.language,
            difficulty: config.difficulty,
            subject: config.header.subject,
            grade: config.header.grade,
          },
          section: blueprintSection || {
            id: section.id,
            code: section.code,
            title: section.title,
            questionType: section.questionType,
            questionCount: section.questions.length,
            attemptCount: section.attemptCount,
            marksPerQuestion: section.marksPerQuestion,
            instructions: section.instructions,
          },
          existingPrompt: question.prompt,
          instruction,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to replace question.');
      }

      const fresh = data.question;
      if (paper) {
        const updatedPaper: GeneratedExamPaper = {
          ...paper,
          sections: paper.sections.map((sec) => {
            if (sec.id !== sectionId) return sec;
            return {
              ...sec,
              questions: sec.questions.map((q) =>
                q.id === questionId
                  ? {
                      ...q,
                      prompt: fresh.prompt || q.prompt,
                      passage: fresh.passage || undefined,
                      options:
                        Array.isArray(fresh.options) && fresh.options.length > 0
                          ? fresh.options
                          : undefined,
                      subQuestions:
                        Array.isArray(fresh.subQuestions) &&
                        fresh.subQuestions.length > 0
                          ? fresh.subQuestions
                          : undefined,
                      matchPairs:
                        Array.isArray(fresh.matchPairs) &&
                        fresh.matchPairs.length > 0
                          ? fresh.matchPairs
                          : undefined,
                      answer: fresh.answer || q.answer,
                      markingHint: fresh.markingHint || undefined,
                    }
                  : q
              ),
            };
          }),
        };
        handlePaperEdit(updatedPaper);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to regenerate question.'
      );
    } finally {
      setRegeneratingQuestionId(null);
    }
  };

  const handleCheckPaper = async () => {
    if (!user) {
      requireAuth('Please sign in with Google to check a solved paper.');
      return;
    }

    if (solvedImages.length === 0) {
      setActiveTab('checker');
      setErrorMsg('Please upload at least one photo of the solved answer sheet to check.');
      return;
    }

    setErrorMsg(null);
    setIsChecking(true);

    try {
      const idToken = await user.getIdToken();
      const selectedSavedTest =
        savedTests.find((t) => t.id === selectedCheckTestId) || savedTests[0] || null;
      const shouldUseSavedTest = Boolean(useSavedTestForCheck && selectedSavedTest);

      const response = await fetch('/api/check-paper', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          solvedImages: solvedImages.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            base64: img.base64,
            note: img.note,
          })),
          referenceImages: shouldUseSavedTest
            ? []
            : referenceImages.map((img) => ({
                name: img.name,
                mimeType: img.mimeType,
                base64: img.base64,
                note: img.note,
              })),
          activePaper: shouldUseSavedTest ? selectedSavedTest?.paper : null,
          options: {
            strictness: checkStrictness,
            language: checkLanguage,
            studentName: checkStudentName,
            examTitle: shouldUseSavedTest
              ? selectedSavedTest?.title
              : config.header.examTitle,
            subject: shouldUseSavedTest
              ? selectedSavedTest?.subject
              : config.header.subject,
            maxMarks: shouldUseSavedTest
              ? selectedSavedTest?.totalMarks
              : checkMaxMarks,
            teacherNote: checkTeacherNote,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to check solved paper.');
      }

      setCheckedReport(data as CheckedPaperReport);
      setMobilePane('preview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while checking the paper.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  const handleGenerateMcqQuiz = async () => {
    if (!user) {
      requireAuth('Please sign in with Google to generate an MCQ quiz.');
      return;
    }

    if (
      images.length === 0 &&
      !quizConfig.topicFocus.trim() &&
      !quizConfig.subject.trim()
    ) {
      setActiveTab('mcq-quiz');
      setErrorMsg(
        'Please upload at least one study photo or enter a subject / topic to generate MCQs.'
      );
      return;
    }

    setErrorMsg(null);
    setIsGeneratingQuiz(true);

    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/api/generate-mcq-quiz', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          images: images.map((img) => ({
            name: img.name,
            mimeType: img.mimeType,
            base64: img.base64,
            note: img.note,
          })),
          quizConfig,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate MCQ quiz.');
      }

      setMcqQuiz(data as GeneratedMcqQuiz);
      setMcqAnswers({});
      setShowQuizResultPanel(false);
      setActiveTab('mcq-quiz');
      setMobilePane('preview');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while generating MCQs.'
      );
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleSelectMcqOption = (questionId: string, optionIndex: number) => {
    if (!mcqQuiz) return;
    setMcqAnswers((prev) => {
      if (typeof prev[questionId] === 'number') return prev;
      const next = { ...prev, [questionId]: optionIndex };
      if (Object.keys(next).length >= mcqQuiz.questions.length) {
        setShowQuizResultPanel(true);
      }
      return next;
    });
  };

  const handleFinishMcqQuiz = () => {
    setShowQuizResultPanel(true);
    setMobilePane('preview');
    window.setTimeout(() => {
      quizResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleJumpToMcqQuestion = (questionId: string) => {
    setMobilePane('preview');
    window.setTimeout(() => {
      document
        .getElementById(`mcq-q-${questionId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const handleRetakeMcqQuiz = () => {
    setMcqAnswers({});
    setShowQuizResultPanel(false);
  };

  const handleRetryWrongMcqs = () => {
    if (!mcqQuiz) return;
    const wrongQuestions = getWrongMcqQuestions(mcqQuiz.questions, mcqAnswers);
    if (wrongQuestions.length === 0) return;
    setMcqQuiz({
      ...mcqQuiz,
      id: `quiz-retry-${Date.now()}`,
      title: `${mcqQuiz.title} (Missed Questions)`,
      questions: wrongQuestions.map((q, idx) => ({
        ...q,
        questionNumber: idx + 1,
      })),
    });
    setMcqAnswers({});
    setShowQuizResultPanel(false);
  };

  const handleDownloadMcqPdf = (mode: 'questions' | 'with_key') => {
    if (!mcqQuiz) return;
    const summary = computeMcqQuizSummary(mcqQuiz, mcqAnswers);
    exportMcqQuizToPdf(mcqQuiz, mode, {
      institutionName: config.header.institutionName,
      resultSummary: summary.attempted > 0 ? summary : null,
    });
  };

  const handleHeaderAction = () => {
    if (!requireAuth('Please sign in with Google to continue.')) return;
    if (activeTab === 'mcq-quiz') {
      if (mcqQuiz) {
        handleDownloadMcqPdf('with_key');
      } else {
        void handleGenerateMcqQuiz();
      }
      return;
    }
    if (activeTab === 'checker') {
      if (checkedReport) {
        exportCheckedReportToPdf(checkedReport, config.header.institutionName);
      } else {
        handleCheckPaper();
      }
      return;
    }
    if (paper) {
      exportExamToPdf(
        paper,
        config,
        config.layout.includeAnswerKeyInPdf ? 'combined' : 'paper'
      );
    } else {
      handleGeneratePaper();
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F3F6F5] text-slate-900 gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
        <p className="text-xs font-medium text-slate-600">Loading ParikshaPress...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6F5] text-slate-900">
      <GoogleAuthModal
        isOpen={showAuthModal && !user}
        isSigningIn={isSigningIn}
        actionPrompt={authActionPrompt}
        errorMsg={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onDismiss={() => setShowAuthModal(false)}
      />

      {/* Strict 3-Zone Top Bar */}
      <header className="no-print bg-[#0D2622] border-b border-[#163B35] px-6 py-3 flex items-center justify-between gap-8">
        <a
          href="/"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Pariksha<span className="text-[#5EEAD4]">Press</span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-teal-100/75">
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('Sign in with Google to create or customize a test paper.')) return;
              if (activeTab !== 'sources' && activeTab !== 'blueprint' && activeTab !== 'settings') {
                setActiveTab('sources');
              }
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeTab === 'sources' || activeTab === 'blueprint' || activeTab === 'settings'
                ? 'text-white border-[#2DD4BF]'
                : 'border-transparent hover:text-white'
            }`}
          >
            Create Paper
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('Sign in with Google to edit questions.')) return;
              setActiveTab('questions');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeTab === 'questions'
                ? 'text-white border-[#2DD4BF]'
                : 'border-transparent hover:text-white'
            }`}
          >
            Edit Questions
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('Sign in with Google to generate and play MCQ quizzes.')) return;
              setActiveTab('mcq-quiz');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeTab === 'mcq-quiz'
                ? 'text-white border-[#2DD4BF]'
                : 'border-transparent hover:text-white'
            }`}
          >
            MCQ Quiz
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('Sign in with Google to view your saved tests.')) return;
              setActiveTab('my-tests');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeTab === 'my-tests'
                ? 'text-white border-[#2DD4BF]'
                : 'border-transparent hover:text-white'
            }`}
          >
            My Tests{savedTests.length > 0 ? ` (${savedTests.length})` : ''}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!requireAuth('Sign in with Google to check solved answer sheets.')) return;
              setActiveTab('checker');
            }}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeTab === 'checker'
                ? 'text-white border-[#2DD4BF]'
                : 'border-transparent hover:text-white'
            }`}
          >
            Check Paper
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <div className="flex items-center gap-1.5 sm:gap-2 pr-0.5 sm:pr-1">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  className="w-6 h-6 rounded-full border border-teal-300/35 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-[#134E4A] border border-[#2DD4BF]/40 text-[#5EEAD4] text-[11px] font-bold flex items-center justify-center">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden sm:inline text-xs font-medium text-teal-50 max-w-[110px] truncate">
                {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-md text-teal-200/75 hover:text-red-300 hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => requireAuth('Sign in with Google to unlock all ParikshaPress features.')}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-[#2DD4BF]/40 bg-[#134E4A]/75 text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}

          <button
            type="button"
            onClick={handleHeaderAction}
            disabled={isGenerating || isChecking || isGeneratingQuiz}
            className="bg-[#2DD4BF] hover:bg-[#5EEAD4] text-[#042F2E] px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            {activeTab === 'mcq-quiz'
              ? mcqQuiz
                ? 'Download MCQs PDF'
                : 'Generate MCQ Quiz'
              : activeTab === 'checker'
                ? checkedReport
                  ? 'Download Report PDF'
                  : 'Check Solved Paper'
                : paper
                  ? 'Download B&W PDF'
                  : 'Generate Paper'}
          </button>
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <div
        className="no-print lg:hidden bg-white border-b border-[#DCE4E1] px-4 py-2 flex items-center justify-between gap-3"
        onClickCapture={(e) => interceptUnauthenticatedInteraction(e)}
      >
        <div className="flex items-center gap-1 p-0.5 bg-[#EEF3F1] rounded-md w-full">
          <button
            type="button"
            onClick={() => setMobilePane('studio')}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              mobilePane === 'studio'
                ? 'bg-white text-[#0F766E] shadow-xs font-semibold'
                : 'text-slate-600'
            }`}
          >
            {activeTab === 'mcq-quiz'
              ? 'Quiz Setup'
              : activeTab === 'checker'
                ? 'Check Paper'
                : 'Configure Test'}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors ${
              mobilePane === 'preview'
                ? 'bg-white text-[#0F766E] shadow-xs font-semibold'
                : 'text-slate-600'
            }`}
          >
            {activeTab === 'mcq-quiz'
              ? 'Interactive Quiz'
              : activeTab === 'checker'
                ? 'Evaluation Sheet'
                : 'B&W Paper Preview'}
          </button>
        </div>
      </div>

      {/* Main Two-Zone Studio Workspace (all actions require Google Sign-In) */}
      <main
        className="flex-1 flex flex-col lg:flex-row min-h-0 lg:h-[calc(100vh-57px)]"
        onClickCapture={(e) => interceptUnauthenticatedInteraction(e)}
        onDropCapture={(e) => interceptUnauthenticatedInteraction(e)}
        onPasteCapture={(e) => interceptUnauthenticatedInteraction(e)}
        onChangeCapture={(e) => interceptUnauthenticatedInteraction(e)}
      >
        {/* Left Zone: Configuration, My Tests & Paper Checker */}
        <section
          className={`no-print w-full lg:w-[490px] xl:w-[530px] shrink-0 flex flex-col bg-white border-r border-[#DCE4E1] min-h-0 ${
            mobilePane === 'preview' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Mobile Full Tab Strip */}
          <div className="md:hidden border-b border-[#DCE4E1] px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-[#F5F8F7]">
            {(
              [
                ['sources', 'Photos'],
                ['blueprint', 'Marks & Sec'],
                ['settings', 'Setup'],
                ['questions', 'Edit'],
                ['mcq-quiz', 'MCQ Quiz'],
                ['my-tests', `My Tests${savedTests.length ? ` (${savedTests.length})` : ''}`],
                ['checker', 'Check'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === key
                    ? 'bg-[#0F766E] text-white'
                    : 'text-slate-700 hover:bg-[#E2EBE8]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Clean 3-Step Segmented Switcher shown only in Create Paper flow on Desktop */}
          {(activeTab === 'sources' || activeTab === 'blueprint' || activeTab === 'settings') && (
            <div className="hidden md:block border-b border-[#DCE4E1] px-5 py-2.5 bg-[#F5F8F7]">
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#E5ECE9] rounded-lg">
                {(
                  [
                    ['sources', '1. Source Photos'],
                    ['blueprint', '2. Marks & Sections'],
                    ['settings', '3. Header & PDF'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-all whitespace-nowrap truncate ${
                      activeTab === key
                        ? 'bg-white text-[#0F766E] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            {errorMsg && (
              <div className="mb-5 p-3 rounded-lg border border-red-300 bg-red-50 text-xs text-red-900 leading-relaxed">
                <strong>Notice:</strong> {errorMsg}
              </div>
            )}

            {activeTab === 'sources' && (
              <SourceUploader
                images={images}
                onChangeImages={setImages}
                topicFocus={config.topicFocus}
                onChangeTopicFocus={(topicFocus) =>
                  setConfig((prev) => ({ ...prev, topicFocus }))
                }
              />
            )}

            {activeTab === 'blueprint' && (
              <BlueprintBuilder
                targetTotalMarks={config.targetTotalMarks}
                onChangeTargetTotalMarks={(targetTotalMarks) =>
                  setConfig((prev) => ({ ...prev, targetTotalMarks }))
                }
                sections={config.sections}
                onChangeSections={(sections) =>
                  setConfig((prev) => ({ ...prev, sections }))
                }
                onApplyPreset={handleApplyPreset}
              />
            )}

            {activeTab === 'settings' && (
              <div className="space-y-6">
                <PaperSettingsPanel config={config} onChangeConfig={setConfig} />
                <div className="pt-4 border-t border-[#DCE4E1] flex justify-end">
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#0F766E] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset settings to default
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'questions' && (
              <QuestionEditor
                paper={paper}
                onChangePaper={handlePaperEdit}
                onRegenerateQuestion={handleRegenerateQuestion}
                regeneratingQuestionId={regeneratingQuestionId}
                onGoToGenerate={() => setActiveTab('sources')}
              />
            )}

            {activeTab === 'my-tests' && (
              <MyTestsPanel
                savedTests={savedTests}
                activeSavedTestId={activeSavedTestId}
                currentPaper={paper}
                isLoadingTests={isLoadingTests}
                isSavingTest={isSavingTest}
                syncError={testsSyncError}
                saveFeedback={saveFeedback}
                onRetrySync={() => {
                  if (user) void syncUserTests(user);
                }}
                onSaveCurrentPaper={() => void handleSaveCurrentCopy()}
                onLoadTest={handleLoadSavedTest}
                onCheckWithTest={handleCheckWithSavedTest}
                onDeleteTest={(id) => void handleDeleteSavedTest(id)}
                onGoToCreate={() => setActiveTab('sources')}
              />
            )}

            {activeTab === 'mcq-quiz' && (
              <McqQuizPanel
                quizConfig={quizConfig}
                onChangeQuizConfig={setQuizConfig}
                images={images}
                onChangeImages={setImages}
                quiz={mcqQuiz}
                answers={mcqAnswers}
                onJumpToQuestion={handleJumpToMcqQuestion}
                onFinishQuiz={handleFinishMcqQuiz}
                onResetQuiz={handleRetakeMcqQuiz}
                onDownloadPdf={handleDownloadMcqPdf}
              />
            )}

            {activeTab === 'checker' && (
              <PaperCheckerPanel
                solvedImages={solvedImages}
                onChangeSolvedImages={setSolvedImages}
                referenceImages={referenceImages}
                onChangeReferenceImages={setReferenceImages}
                useSavedTest={useSavedTestForCheck}
                onChangeUseSavedTest={setUseSavedTestForCheck}
                savedTests={savedTests}
                selectedSavedTestId={selectedCheckTestId}
                onSelectSavedTestId={setSelectedCheckTestId}
                onGoToMyTests={() => setActiveTab('my-tests')}
                studentName={checkStudentName}
                onChangeStudentName={setCheckStudentName}
                strictness={checkStrictness}
                onChangeStrictness={setCheckStrictness}
                feedbackLanguage={checkLanguage}
                onChangeFeedbackLanguage={setCheckLanguage}
                customMaxMarks={checkMaxMarks}
                onChangeCustomMaxMarks={setCheckMaxMarks}
                teacherNote={checkTeacherNote}
                onChangeTeacherNote={setCheckTeacherNote}
                report={checkedReport}
                onChangeReport={setCheckedReport}
              />
            )}
          </div>

          {/* Sticky Action Footer inside Left Panel */}
          <div className="border-t border-[#DCE4E1] bg-[#F5F8F7] px-5 py-3.5 flex items-center justify-between gap-4">
            {activeTab === 'mcq-quiz' ? (
              <>
                <div className="text-xs text-slate-600 font-mono-tabular">
                  <strong className="text-[#0F766E]">{quizConfig.questionCount} MCQs</strong>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>
                    {Math.round(quizConfig.questionCount * quizConfig.marksPerQuestion * 100) / 100} Marks
                  </span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{images.length} Pics</span>
                </div>

                <button
                  type="button"
                  onClick={() => void handleGenerateMcqQuiz()}
                  disabled={isGeneratingQuiz}
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  {isGeneratingQuiz && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isGeneratingQuiz
                    ? 'Generating MCQs...'
                    : mcqQuiz
                      ? 'Regenerate Quiz'
                      : 'Generate MCQ Quiz'}
                </button>
              </>
            ) : activeTab === 'checker' ? (
              <>
                <div className="text-xs text-slate-600 font-mono-tabular">
                  <span>{solvedImages.length} Solved Pics</span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{checkStrictness}</span>
                  {checkedReport && (
                    <>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <strong className="text-[#0F766E]">
                        {checkedReport.totalAwarded}/{checkedReport.totalMaxMarks}
                      </strong>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCheckPaper}
                  disabled={isChecking}
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  {isChecking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isChecking
                    ? 'Checking Sheet...'
                    : checkedReport
                      ? 'Re-check Paper'
                      : 'Check Solved Paper'}
                </button>
              </>
            ) : (
              <>
                <div className="text-xs text-slate-600 font-mono-tabular">
                  <strong className="text-[#0F766E]">{configuredTotal} Marks</strong>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{config.sections.length} Sec</span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{totalQuestions} Qs</span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span>{images.length} Pics</span>
                </div>

                <button
                  type="button"
                  onClick={handleGeneratePaper}
                  disabled={isGenerating}
                  className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  {isGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {isGenerating
                    ? 'Generating Test...'
                    : paper
                      ? 'Regenerate Test Paper'
                      : 'Generate Test Paper'}
                </button>
              </>
            )}
          </div>
        </section>

        {/* Right Zone: Live Black & White A4 Paper Preview / Evaluation Sheet / MCQ Quiz */}
        <section
          className={`flex-1 flex flex-col min-w-0 min-h-0 ${
            mobilePane === 'studio' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {activeTab === 'mcq-quiz' ? (
            <McqQuizStage
              quiz={mcqQuiz}
              answers={mcqAnswers}
              showResultPanel={showQuizResultPanel}
              isGenerating={isGeneratingQuiz}
              resultSectionRef={quizResultRef}
              onSelectOption={handleSelectMcqOption}
              onFinishQuiz={handleFinishMcqQuiz}
              onRetakeQuiz={handleRetakeMcqQuiz}
              onRetryWrongOnly={handleRetryWrongMcqs}
              onGenerateQuiz={() => void handleGenerateMcqQuiz()}
              onDownloadPdf={handleDownloadMcqPdf}
            />
          ) : activeTab === 'checker' ? (
            <CheckedReportPreview
              config={config}
              report={checkedReport}
              isChecking={isChecking}
            />
          ) : (
            <PaperPreview
              config={config}
              paper={paper}
              isGenerating={isGenerating}
            />
          )}
        </section>
      </main>
    </div>
  );
}
