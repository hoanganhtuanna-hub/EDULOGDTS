# Security Specification — EduLog VN

## Architecture Model
Per user requirement ("không cần tài khoản admin, khi vào webapp sẽ vào trực tiếp"), the application operates as an open-entry school academic workspace without a login wall, backed by strict schema-enforced Firestore rules:
- No PII (home addresses, personal phone numbers, national IDs, emails) is stored in any collection.
- Every collection enforces strict `isValidId()`, `keys().hasAll(...)`, `keys().hasOnly(...)`, string `.size()` limits, numeric range constraints, enum checks, immutable `createdAt`, and server timestamp verification (`request.time`).
- Global catch-all `match /{document=**} { allow read, write: if false; }` denies access to any undeclared collection.

## Data Invariants
1. `schoolMeta`: `currentSemester` in `['HK1', 'HK2']`, `currentWeek` integer/number 1..35, `schoolName` non-empty <= 150 chars.
2. `teachers`: `code` matches `^[a-zA-Z0-9_-]+$` <= 24 chars, `targetPeriodsPerWeek` 0..40.
3. `classes`: `gradeLevel` 1..12, `studentCount` 0..100.
4. `subjects`: `code` matches `^[a-zA-Z0-9_-]+$`, `totalPeriodsHK1`/`HK2` 1..200.
5. `students`: `gender` in `['Nam', 'Nữ']`, `conduct` in `['Tốt', 'Khá', 'Đạt', 'Chưa đạt']`, `status` in `['active', 'transferred']`.
6. `teachingPlans`: `semester` in `['HK1', 'HK2']`, `lessonNumber` 1..200, `plannedWeek` 1..35, `periodsCount` 1..6, `status` in `['planned', 'in_progress', 'completed']`.
7. `timetableSlots`: `dayOfWeek` 2..7, `period` 1..10, `semester` in `['HK1', 'HK2']`.
8. `logbookEntries`: `lessonScore` 0..10, `lessonRating` in `['Tốt', 'Khá', 'Trung bình', 'Yếu']`, `absentCount >= 0 && absentCount <= totalStudents`.
9. `attendanceRecords`: `status` in `['excused', 'unexcused', 'late']`, `period` 1..10.
10. `periodicGrades`: score fields (`tx1`, `tx2`, `tx3`, `gk`, `ck`, `avgScore`) are `-1` (ungraded sentinel) or `0..10`, `rankLabel` in `['Tốt', 'Khá', 'Đạt', 'Chưa đạt', 'Chưa có']`.

## Dirty Dozen Adversarial Payloads (Must Be Rejected)
1. Shadow field injection (`isAdmin: true`) on `teachers` create/update -> rejected by `keys().hasOnly(...)`.
2. Oversized string (> 200 chars) in `lessonTitle` on `teachingPlans` -> rejected by `.size() <= 200`.
3. Invalid document ID (`../../etc/passwd` or > 128 chars) -> rejected by `isValidId()`.
4. Invalid enum `status: 'hacked'` on `teachingPlans` -> rejected by enum list check.
5. Client-forged `createdAt` not matching `request.time` -> rejected by temporal integrity check.
6. Mutating `createdAt` during `update` -> rejected by `incoming().createdAt == existing().createdAt`.
7. Out-of-range grade `ck: 15` on `periodicGrades` -> rejected by `isScore(data.ck)`.
8. Negative `absentCount: -3` or `absentCount > totalStudents` on `logbookEntries` -> rejected.
9. Undeclared collection write `/adminSecrets/doc1` -> rejected by global default-deny catch-all.
10. Invalid `dayOfWeek: 9` on `timetableSlots` -> rejected by `dayOfWeek >= 2 && dayOfWeek <= 7`.
11. Missing required field `lessonTitle` on `logbookEntries` -> rejected by `keys().hasAll(...)`.
12. Ghost key `extraPayload` during partial update -> rejected by `affectedKeys().hasOnly(...)`.
