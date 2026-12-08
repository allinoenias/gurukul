import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  APPLYING_CLASS,
  CurrentClassOption,
  EXAM_FORMAT,
  ExamModeOption,
  generateRegistrationIdentifiers,
  GEST_SUBJECTS,
  RegistrationFormValues,
  sanitizeFormValues,
  SavedRegistration,
  validateForm,
} from './validation';

function isFirestorePermissionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const message = error instanceof Error ? error.message : String(error);
  return (
    code.includes('permission-denied') ||
    message.toLowerCase().includes('missing or insufficient permissions')
  );
}

export async function submitGestRegistration(
  rawValues: RegistrationFormValues,
): Promise<SavedRegistration> {
  const sanitized = sanitizeFormValues(rawValues);
  const errors = validateForm(sanitized);

  if (Object.keys(errors).length > 0) {
    throw new Error('Please review the highlighted fields before submitting.');
  }

  const { docId, referenceId } = generateRegistrationIdentifiers();
  const docPath = `registrations/${docId}`;

  const textFields = {
    referenceId,
    studentName: sanitized.studentName,
    parentName: sanitized.parentName,
    email: sanitized.email,
    phone: sanitized.phone,
    currentSchool: sanitized.currentSchool,
    currentClass: sanitized.currentClass as CurrentClassOption,
    applyingClass: APPLYING_CLASS,
    examMode: sanitized.examMode as ExamModeOption,
    examFormat: EXAM_FORMAT,
    subjects: [...GEST_SUBJECTS],
  };

  // 1. Save full record (including compressed passport photo) to backend SQLite store for Admin Panel
  const apiResponse = await fetch('/api/registrations', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      docId,
      ...textFields,
      photoDataUrl: sanitized.photoDataUrl,
    }),
  });

  const contentType = apiResponse.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!apiResponse.ok || !isJson) {
    const errBody = isJson
      ? ((await apiResponse.json().catch(() => null)) as { error?: string } | null)
      : null;
    throw new Error(
      errBody?.error || 'Could not save your registration right now. Please try again.',
    );
  }

  // 2. Persist validated text record to Firebase Firestore (no base64 blobs stored in Firestore)
  try {
    await setDoc(doc(db, 'registrations', docId), {
      ...textFields,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
    console.warn('Firestore backup write encountered an error:', error);
  }

  const submittedAtDisplay = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  return {
    docId,
    ...textFields,
    photoDataUrl: sanitized.photoDataUrl,
    submittedAtDisplay,
  };
}
