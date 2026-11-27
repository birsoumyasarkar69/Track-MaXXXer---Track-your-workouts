# LiftLog Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`workouts`, `state`, `customExercises`) is strictly owned by `userId == request.auth.uid`, with `request.auth.token.email_verified == true`.
2. No user can list `/users` (prevents user/PII enumeration).
3. Document IDs (`userId`, `workoutId`, `exerciseId`) must satisfy `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars).
4. All creates and updates must pass strict `keys().hasAll(...)` and `keys().hasOnly(...)` validation helpers with bounded string lengths, bounded list sizes (`exercises.size() <= 40`, `pinnedExerciseIds.size() <= 200`), and server timestamp checks (`request.time`) on `createdAt`/`uploadedAt`/`updatedAt`.
5. For `workouts`, `expireAt` must be strictly greater than `uploadedAt` (`expireAt is timestamp && uploadedAt == request.time && expireAt > uploadedAt`).
6. `userId` and `createdAt`/`uploadedAt` are immutable on update.
7. List queries on `workouts` and `customExercises` enforce `resource.data.userId == request.auth.uid`.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read/write**: `request.auth == null` reading `/users/u1/workouts/w1`.
2. **Cross-user read**: Authenticated `u2` reading `/users/u1/state/settings`.
3. **Cross-user workout write**: Authenticated `u2` creating `/users/u1/workouts/w1` with `userId: "u2"`.
4. **Identity spoofing in payload**: Authenticated `u1` creating `/users/u1/workouts/w1` with `userId: "u2"`.
5. **Unverified email write**: Authenticated `u1` with `email_verified: false` writing `/users/u1/state/draft`.
6. **Shadow/Ghost field injection**: Authenticated `u1` creating `/users/u1/state/settings` with extra `isAdmin: true` field.
7. **ID poisoning (1.5KB ID or slash/dot)**: Authenticated `u1` creating `/users/u1/workouts/${'a'.repeat(500)}`.
8. **Denial-of-Wallet oversized note**: Authenticated `u1` creating `/users/u1/workouts/w1` with `note` of 50,000 characters.
9. **Oversized exercises array**: Authenticated `u1` creating `/users/u1/state/draft` with 100 exercises (> 40 limit).
10. **Client-forged timestamp**: Authenticated `u1` creating `/users/u1/workouts/w1` with `uploadedAt` != `request.time`.
11. **Invalid unit enum / value poisoning**: Authenticated `u1` updating `/users/u1/state/settings` with `unit: "stones"`.
12. **User directory scraping (`list /users`)**: Authenticated `u1` listing `/users`.
