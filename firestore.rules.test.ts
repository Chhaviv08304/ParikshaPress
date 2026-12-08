/**
 * Security Rules Verification Spec for ParikshaPress
 * Covers the Dirty Dozen adversarial payloads against DRAFT_firestore.rules / firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated get on /users/userA', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified email create on /users/userA', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user get on /users/userA as userB', expected: 'PERMISSION_DENIED' },
  { name: 'Collection list on /users', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow field isAdmin=true on /users/userA create', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized displayName (>120 chars) on /users/userA update', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp on /users/userA create', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user create on /users/userA/tests/t1 as userB', expected: 'PERMISSION_DENIED' },
  { name: 'Spoofed ownerId inside /users/userA/tests/t1 by userA', expected: 'PERMISSION_DENIED' },
  { name: 'Invalid testId (>128 chars or non-alphanumeric) on /users/userA/tests', expected: 'PERMISSION_DENIED' },
  { name: 'Mutating immutable ownerId or createdAt on test update', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-user list query on /users/userA/tests as userB', expected: 'PERMISSION_DENIED' },
] as const;
