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
  SubmissionDeviceOption,
  validateForm,
} from './validation';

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

  const sharedFields = {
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
    submissionDevice: sanitized.submissionDevice as SubmissionDeviceOption,
    subjects: [...GEST_SUBJECTS],
  };

  // 1. Save to backend SQLite store so records are immediately available in the Admin Panel
  const apiResponse = await fetch('/api/registrations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ docId, ...sharedFields }),
  });

  if (!apiResponse.ok) {
    const errBody = (await apiResponse.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errBody?.error || 'Could not save registration right now. Please try again.');
  }

  // 2. Persist validated record to Firebase Firestore
  try {
    await setDoc(doc(db, 'registrations', docId), {
      ...sharedFields,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const submittedAtDisplay = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  return {
    docId,
    ...sharedFields,
    submittedAtDisplay,
  };
}
