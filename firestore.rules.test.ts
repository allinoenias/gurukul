/**
 * Phase 0 Security Rules Verification Specification for GEST Registrations.
 * Documents and validates the 12 adversarial payloads ("Dirty Dozen") against
 * the blueprint validation contract mirrored in firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'get' | 'list' | 'update' | 'delete';
  docId: string;
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

const VALID_BASE_PAYLOAD = {
  referenceId: 'GEST-2026-AB12CD',
  studentName: 'Aarav Borah',
  parentName: 'Pranab Borah',
  email: 'aarav.borah@example.com',
  phone: '9864012345',
  currentSchool: "St. Xavier's Higher Secondary School",
  currentClass: 'Class VIII (Pursuing)',
  applyingClass: 'Class IX',
  examMode: 'Offline',
  examFormat: 'MCQ',
  subjects: ['Mathematics', 'Science', 'English', 'Social Science'],
  createdAt: 'SERVER_TIMESTAMP',
};

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection',
    operation: 'create',
    docId: 'reg_2026_valid01',
    payload: { ...VALID_BASE_PAYLOAD, isApproved: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Invalid Student Name Characters',
    operation: 'create',
    docId: 'reg_2026_valid02',
    payload: { ...VALID_BASE_PAYLOAD, studentName: '12345 <script>' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Malformed Email Address',
    operation: 'create',
    docId: 'reg_2026_valid03',
    payload: { ...VALID_BASE_PAYLOAD, email: 'invalid-email' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Invalid Indian Mobile Number',
    operation: 'create',
    docId: 'reg_2026_valid04',
    payload: { ...VALID_BASE_PAYLOAD, phone: '1234567890' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Oversized Student Name Resource Poisoning',
    operation: 'create',
    docId: 'reg_2026_valid05',
    payload: { ...VALID_BASE_PAYLOAD, studentName: 'A'.repeat(120) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    docId: 'bad$id!' + 'x'.repeat(150),
    payload: { ...VALID_BASE_PAYLOAD },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Disallowed Exam Mode Enum',
    operation: 'create',
    docId: 'reg_2026_valid07',
    payload: { ...VALID_BASE_PAYLOAD, examMode: 'Hybrid' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Tampered Applying Class',
    operation: 'create',
    docId: 'reg_2026_valid08',
    payload: { ...VALID_BASE_PAYLOAD, applyingClass: 'Class XII' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Poisoned Subjects Array',
    operation: 'create',
    docId: 'reg_2026_valid09',
    payload: { ...VALID_BASE_PAYLOAD, subjects: ['Mathematics', 'Unknown'] },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    docId: 'reg_2026_valid10',
    payload: { ...VALID_BASE_PAYLOAD, createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Public PII Collection Read/List Scrape',
    operation: 'list',
    docId: '',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Post-Create Document Tampering',
    operation: 'update',
    docId: 'reg_2026_valid01',
    payload: { examMode: 'Online' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
