# Security Spec — NCare Farmer Community Chat

## 1. Data Invariants
- Messages live exclusively under `/chatRooms/{roomId}/messages/{messageId}` where `roomId` is one of `['general', 'disease', 'market', 'feed']`.
- Only authenticated users with verified emails (`request.auth != null && request.auth.token.email_verified == true`) can read, list, create, update, or delete messages.
- Every created message must set `authorId == request.auth.uid`, `roomId == path roomId`, and `createdAt == request.time`.
- No PII (`email`, `phone`, `mobile`, `address`) is permitted in any message document.
- Only the original author (`existing().authorId == request.auth.uid`) can edit (`text`, `updatedAt` only) or delete their own message.
- `authorId`, `roomId`, and `createdAt` are immutable after creation.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/chatRooms/general/messages/m1` → DENIED
2. Unverified email (`email_verified: false`) attempting create → DENIED
3. Spoofed `authorId` (different from `request.auth.uid`) → DENIED
4. Invalid room path (`/chatRooms/hacked/messages/m1`) → DENIED
5. Shadow/ghost field on create (e.g., `isAdmin: true`) → DENIED
6. PII injection (`phone` or `email` field on create) → DENIED
7. Oversized `text` (> 600 chars) or empty `text` → DENIED
8. Forged client `createdAt` timestamp (not `request.time`) → DENIED
9. Cross-user update (User B editing User A's message) → DENIED
10. Immutable field tamper on update (changing `authorId`, `roomId`, or `createdAt`) → DENIED
11. Cross-user delete (User B deleting User A's message) → DENIED
12. Poisoned document ID (`../../bad` or >128 chars) → DENIED

## 3. Private Farmer Data & Migration (`users/{uid}/...`)
- All personal farm data (batches, eggs, mortality, vaccinations, incubator, expenses/moneyEntries, dues/udharRecords, scans/scanHistory, tasks/dailyTasks, health module state) lives strictly under `/users/{uid}/...`.
- `isOwner(uid)` requires `isVerifiedOrPhoneUser() && isValidId(uid) && request.auth.uid == uid` so only Phone OTP (or verified email) Firebase Auth sessions can read or write private farm data.
- `/users/{uid}/state/health` enforces strict `hasOnly()` allowlist, bounded array sizes, valid map types, and `updatedAt == request.time`.
- `/users/{uid}/state/migration` is a create-only sentinel document (`allow update: if false`) with `migratedAt == request.time`, `version is number`, `migratedCount is number`, and bounded `migratedKeys` list so first-login migration runs once per user.
- Adversarial checks:
  - Cross-user read/write to `/users/{otherUid}/state/health` or `/users/{otherUid}/batches/...` → DENIED
  - Unauthenticated or unverified write to `/users/{uid}/...` → DENIED
  - Shadow/ghost fields on `/users/{uid}/state/health` or `/users/{uid}/state/migration` → DENIED
  - Oversized arrays (> 300 records) in `/users/{uid}/state/health` → DENIED
  - Forged `migratedAt` / `updatedAt` timestamps (not `request.time`) → DENIED
  - Overwriting `/users/{uid}/state/migration` after creation → DENIED

