# Security Specification: ParikshaPress Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All paths outside `/users/{userId}` and `/users/{userId}/tests/{testId}` are strictly denied.
2. **Verified Identity**: Only authenticated users with verified emails (`request.auth.token.email_verified == true`) can read or write their own records.
3. **PII Isolation**: User profile documents (`/users/{userId}`) contain email addresses and display names; only the exact matching `userId == request.auth.uid` can `get`, `create`, or `update` their own profile. `list` on `/users` is strictly forbidden.
4. **Master Gate & Ownership**: Every test document at `/users/{userId}/tests/{testId}` must match both the path `{userId}` and `ownerId == request.auth.uid` on reads, lists, creates, updates, and deletes, and parent `/users/{userId}` must exist (verified via `exists()` on create) or be owned by `request.auth.uid`.
5. **Strict Schema & Bounds**: Every string field enforces `.size() <= maxLength`, IDs match `^[a-zA-Z0-9_\-]+$`, `totalMarks` and `questionCount` are bounded positive numbers, and `createdAt` / `ownerId` / `uid` / `id` are immutable after creation.
6. **Temporal Integrity**: `createdAt` on create and `updatedAt` / `serverUpdatedAt` on update must equal `request.time`.

## 2. "Dirty Dozen" Adversarial Payloads
1. Unauthenticated `get` on `/users/userA`.
2. Unverified email (`email_verified: false`) `create` on `/users/userA`.
3. Cross-user `get` on `/users/userA` as `userB`.
4. `list` query on `/users` collection by an authenticated user.
5. Shadow field injection (`isAdmin: true`) on `/users/userA` create.
6. Oversized `displayName` (> 120 chars) on `/users/userA` update.
7. Client-forged `createdAt` timestamp on `/users/userA` create.
8. Cross-user `create` on `/users/userA/tests/t1` by `userB` with `ownerId: "userA"`.
9. Spoofed `ownerId` (`ownerId: "userB"`) inside `/users/userA/tests/t1` created by `userA`.
10. Oversized `testId` (> 128 chars or invalid characters like `../bad`) on `/users/userA/tests/{testId}`.
11. Mutating immutable `ownerId` or `createdAt` during update on `/users/userA/tests/t1`.
12. `list` query on `/users/userA/tests` by `userB`.
