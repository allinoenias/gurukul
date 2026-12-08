import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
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

export interface AdminRegistrationRecord {
  docId: string;
  referenceId: string;
  studentName: string;
  parentName: string;
  email: string;
  phone: string;
  currentSchool: string;
  currentClass: string;
  applyingClass: string;
  examMode: string;
  examFormat: string;
  subjects: string[];
  photoDataUrl: string;
  createdAtMs: number;
  createdAtDisplay: string;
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

  const registrationFields = {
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
    photoDataUrl: sanitized.photoDataUrl,
    subjects: [...GEST_SUBJECTS],
  };

  try {
    await setDoc(doc(db, 'registrations', docId), {
      ...registrationFields,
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
    ...registrationFields,
    submittedAtDisplay,
  };
}

export async function checkIsAuthorizedAdmin(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminRegistrations(): Promise<AdminRegistrationRecord[]> {
  const path = 'registrations';
  try {
    // Single-field where clause matches firestore.rules without requiring a composite index
    const q = query(
      collection(db, path),
      where('applyingClass', '==', APPLYING_CLASS),
      limit(2000),
    );
    const snapshot = await getDocs(q);

    const records: AdminRegistrationRecord[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      const createdAtField = data.createdAt;
      const createdAtMs =
        createdAtField instanceof Timestamp
          ? createdAtField.toMillis()
          : typeof createdAtField === 'string'
            ? Date.parse(createdAtField) || 0
            : 0;

      const createdAtDisplay = createdAtMs
        ? new Intl.DateTimeFormat('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(createdAtMs))
        : '—';

      return {
        docId: docSnap.id,
        referenceId: String(data.referenceId || ''),
        studentName: String(data.studentName || ''),
        parentName: String(data.parentName || ''),
        email: String(data.email || ''),
        phone: String(data.phone || ''),
        currentSchool: String(data.currentSchool || ''),
        currentClass: String(data.currentClass || ''),
        applyingClass: String(data.applyingClass || APPLYING_CLASS),
        examMode: String(data.examMode || ''),
        examFormat: String(data.examFormat || EXAM_FORMAT),
        subjects: Array.isArray(data.subjects) ? (data.subjects as string[]) : [...GEST_SUBJECTS],
        photoDataUrl: typeof data.photoDataUrl === 'string' ? data.photoDataUrl : '',
        createdAtMs,
        createdAtDisplay,
      };
    });

    // Sort newest first in memory
    records.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAdminRegistration(docId: string): Promise<void> {
  const path = `registrations/${docId}`;
  try {
    await deleteDoc(doc(db, 'registrations', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteMultipleAdminRegistrations(docIds: string[]): Promise<void> {
  if (docIds.length === 0) return;
  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < docIds.length; i += CHUNK_SIZE) {
      const chunk = docIds.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'registrations', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'registrations');
  }
}

