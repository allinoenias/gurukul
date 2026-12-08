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

  const firestorePayload = {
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
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'registrations', docId), firestorePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const submittedAtDisplay = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());

  return {
    docId,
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
    submittedAtDisplay,
  };
}
