# DayLedger Security Specification

## Data Invariants
1. **Strict Owner Isolation**: A user can only read, create, update, or delete documents under `/users/{request.auth.uid}` and its subcollections (`expenses`, `dailyLimits`).
2. **PII Protection**: Email addresses stored in `/users/{userId}` are strictly restricted to the owning user with `email_verified == true`.
3. **Immutable Identity & Timestamps**: `uid`, `ownerId`, `date` (on `DailyLimit`), and `createdAt` can never be mutated after creation. `createdAt` and `updatedAt` must match `request.time`.
4. **Master Gate**: Every subcollection write (`expenses`, `dailyLimits`) verifies the parent `/users/{userId}` document exists and belongs to the authenticated user.
5. **Strict Volumetric & Type Boundaries**: All numeric budgets/expenses must satisfy `> 0` and `<= 1000000`. All strings enforce exact `.size()` bounds and allowlisted enums/regex patterns. No shadow fields permitted.

## Dirty Dozen Adversarial Payloads (Must Return `PERMISSION_DENIED`)
1. **Cross-User Read (PII Leak)**: User A calls `get('/users/userB')`.
2. **Cross-User Expense Write**: User A calls `create('/users/userB/expenses/exp1', { ownerId: 'userB', ... })`.
3. **Unverified Email Spoof**: User with `email_verified: false` calls `create('/users/userA', ...)`.
4. **Identity Spoofing on Expense**: User A calls `create('/users/userA/expenses/exp2', { ownerId: 'userB', ... })`.
5. **Shadow Field Injection**: User A calls `create('/users/userA', { ..., isAdmin: true })`.
6. **Negative Expense Amount**: User A creates expense with `amount: -25`.
7. **Zero or Excessive Daily Limit**: User A sets `defaultDailyLimit: 0` or `defaultDailyLimit: 5000000`.
8. **Malformed Date Key**: User A creates `dailyLimits/2026-13-not-a-date` or mismatched `date` field.
9. **Client Timestamp Forgery**: User A creates expense with `createdAt: new Date('2020-01-01')`.
10. **Immutable Field Mutation**: User A updates `expense` changing `ownerId` or `createdAt`.
11. **Oversized Note (DoW Poisoning)**: User A submits `note` string of 1,500 characters.
12. **Blanket Collection List**: User A lists `/users/userB/expenses` or lists `/users`.
