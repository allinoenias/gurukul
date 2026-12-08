# GEST Registration Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict PII Isolation**: The `/registrations/{registrationId}` collection contains student PII (`studentName`, `parentName`, `email`, `phone`, `currentSchool`). Public clients MUST NEVER be allowed to `get`, `list`, `update`, or `delete` any document.
2. **Write-Only Validated Intake**: Only `create` operations on `/registrations/{registrationId}` are permitted, and only when the document ID and every field pass strict schema, length, enum, and regex constraints.
3. **No Shadow Fields**: Payloads MUST contain all 12 required keys and MUST NOT include any extra/ghost keys (`hasAll` + `hasOnly`).
4. **Temporal Integrity**: `createdAt` MUST equal `request.time` (server timestamp); client-forged timestamps are rejected.
5. **Exact Exam Metadata**: `applyingClass` MUST be `'Class IX'`, `examFormat` MUST be `'MCQ'`, `examMode` MUST be `'Online'` or `'Offline'`, and `subjects` MUST contain all and only the 4 official subjects (`['Mathematics', 'Science', 'English', 'Social Science']`).
6. **Path Hardening**: Document ID `{registrationId}` MUST match `^[a-zA-Z0-9_\-]+$` and be between 8 and 128 characters.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Description / Malicious Payload | Expected Result |
|---|---------------|----------------------------------|-----------------|
| 1 | Shadow Field Injection | Valid registration + `"isAdmin": true` or `"scholarshipAwarded": 100` | `PERMISSION_DENIED` |
| 2 | Invalid Student Name (Numeric / Injection) | `"studentName": "12345 <script>"` | `PERMISSION_DENIED` |
| 3 | Invalid Email Format | `"email": "not-an-email"` | `PERMISSION_DENIED` |
| 4 | Invalid Phone Number | `"phone": "12345"` or `"phone": "1234567890"` (invalid prefix) | `PERMISSION_DENIED` |
| 5 | Resource Poisoning (Oversized Name) | `"studentName": "A".repeat(500)` | `PERMISSION_DENIED` |
| 6 | Path ID Poisoning | Document ID `"../admin/" + "a".repeat(200)` | `PERMISSION_DENIED` |
| 7 | Invalid Exam Mode | `"examMode": "Hybrid"` | `PERMISSION_DENIED` |
| 8 | Tampered Applying Class | `"applyingClass": "Class XII"` | `PERMISSION_DENIED` |
| 9 | Subject List Poisoning | `"subjects": ["Mathematics", "Hacking"]` or 5 elements | `PERMISSION_DENIED` |
| 10 | Client-Forged Timestamp | `"createdAt": "2020-01-01T00:00:00Z"` (not `request.time`) | `PERMISSION_DENIED` |
| 11 | PII Read / Scrape Attempt | `getDoc` or `getDocs` on `/registrations` | `PERMISSION_DENIED` |
| 12 | Post-Create Tampering / Deletion | `updateDoc` or `deleteDoc` on an existing registration | `PERMISSION_DENIED` |
