/**
 * Validation Blueprint & WhatsApp Payload Builder for GEST Class IX.
 * All length limits, enums, and regex patterns mirror firebase-blueprint.json,
 * firestore.rules, and server.ts verbatim to guarantee end-to-end synchronicity.
 */

export const SCHOOL_NAME = 'Gurukul Senior Secondary School, Dibrugarh';
export const SCHOOL_ADDRESS = 'West Milan Nagar, P Lane, Dibrugarh, Assam – 786003';
export const EXAM_SHORT_NAME = 'GEST';
export const EXAM_FULL_NAME = 'Gurukul Entrance Scholarship Test';
export const APPLYING_CLASS = 'Class IX' as const;
export const EXAM_FORMAT = 'MCQ' as const;

export const WHATSAPP_NUMBER_DISPLAY = '+91 8486820329';
export const WHATSAPP_NUMBER_E164 = '918486820329';

export const GEST_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Social Science',
] as const;

export const CURRENT_CLASS_OPTIONS = [
  'Class VIII (Pursuing)',
  'Class VIII (Passed)',
  'Class IX (Pursuing)',
] as const;

export type CurrentClassOption = (typeof CURRENT_CLASS_OPTIONS)[number];

export const EXAM_MODES = ['Online', 'Offline'] as const;
export type ExamModeOption = (typeof EXAM_MODES)[number];

export const SUBMISSION_DEVICES = ['Mobile', 'Computer'] as const;
export type SubmissionDeviceOption = (typeof SUBMISSION_DEVICES)[number];

// Verbatim blueprint constraints from firebase-blueprint.json
export const VALIDATION_CONSTRAINTS = {
  referenceId: {
    minLength: 16,
    maxLength: 16,
    pattern: /^GEST-2026-[A-Z0-9]{6}$/,
  },
  studentName: {
    minLength: 2,
    maxLength: 80,
    pattern: /^[A-Za-z][A-Za-z .'-]{1,79}$/,
  },
  parentName: {
    minLength: 2,
    maxLength: 80,
    pattern: /^[A-Za-z][A-Za-z .'-]{1,79}$/,
  },
  email: {
    minLength: 5,
    maxLength: 120,
    pattern: /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/,
  },
  phone: {
    minLength: 10,
    maxLength: 10,
    pattern: /^[6-9][0-9]{9}$/,
  },
  currentSchool: {
    minLength: 2,
    maxLength: 120,
    pattern: /^[A-Za-z0-9][A-Za-z0-9 .,'&()\-/]{1,119}$/,
  },
} as const;

export interface RegistrationFormValues {
  studentName: string;
  parentName: string;
  email: string;
  phone: string;
  currentSchool: string;
  currentClass: CurrentClassOption | '';
  examMode: ExamModeOption | '';
  submissionDevice: SubmissionDeviceOption;
}

export type RegistrationField = keyof RegistrationFormValues;
export type RegistrationErrors = Partial<Record<RegistrationField, string>>;

export interface SavedRegistration {
  docId: string;
  referenceId: string;
  studentName: string;
  parentName: string;
  email: string;
  phone: string;
  currentSchool: string;
  currentClass: CurrentClassOption;
  applyingClass: typeof APPLYING_CLASS;
  examMode: ExamModeOption;
  examFormat: typeof EXAM_FORMAT;
  submissionDevice: SubmissionDeviceOption;
  subjects: readonly string[];
  submittedAtDisplay: string;
}

export function detectDefaultDevice(): SubmissionDeviceOption {
  if (typeof window === 'undefined') return 'Mobile';
  const isNarrow = window.innerWidth < 768;
  const isTouchUa = /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
  return isNarrow || isTouchUa ? 'Mobile' : 'Computer';
}

export function createInitialFormValues(): RegistrationFormValues {
  return {
    studentName: '',
    parentName: '',
    email: '',
    phone: '',
    currentSchool: '',
    currentClass: '',
    examMode: 'Offline',
    submissionDevice: detectDefaultDevice(),
  };
}

function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizePhoneDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits.slice(0, 10);
}

export function sanitizeFormValues(values: RegistrationFormValues): RegistrationFormValues {
  return {
    studentName: collapseSpaces(values.studentName).slice(0, VALIDATION_CONSTRAINTS.studentName.maxLength),
    parentName: collapseSpaces(values.parentName).slice(0, VALIDATION_CONSTRAINTS.parentName.maxLength),
    email: values.email.trim().toLowerCase().slice(0, VALIDATION_CONSTRAINTS.email.maxLength),
    phone: normalizePhoneDigits(values.phone),
    currentSchool: collapseSpaces(values.currentSchool).slice(0, VALIDATION_CONSTRAINTS.currentSchool.maxLength),
    currentClass: values.currentClass,
    examMode: values.examMode,
    submissionDevice: values.submissionDevice,
  };
}

export function validateField(field: RegistrationField, rawValue: string): string | undefined {
  switch (field) {
    case 'studentName': {
      const val = collapseSpaces(rawValue);
      if (!val) return 'Please enter the student’s full name.';
      if (val.length < VALIDATION_CONSTRAINTS.studentName.minLength) {
        return 'Student name must be at least 2 characters.';
      }
      if (val.length > VALIDATION_CONSTRAINTS.studentName.maxLength) {
        return 'Student name must not exceed 80 characters.';
      }
      if (!VALIDATION_CONSTRAINTS.studentName.pattern.test(val)) {
        return 'Use letters only (spaces, periods, apostrophes, or hyphens allowed).';
      }
      return undefined;
    }

    case 'parentName': {
      const val = collapseSpaces(rawValue);
      if (!val) return 'Please enter a parent or guardian name.';
      if (val.length < VALIDATION_CONSTRAINTS.parentName.minLength) {
        return 'Parent or guardian name must be at least 2 characters.';
      }
      if (val.length > VALIDATION_CONSTRAINTS.parentName.maxLength) {
        return 'Parent or guardian name must not exceed 80 characters.';
      }
      if (!VALIDATION_CONSTRAINTS.parentName.pattern.test(val)) {
        return 'Use letters only (spaces, periods, apostrophes, or hyphens allowed).';
      }
      return undefined;
    }

    case 'email': {
      const val = rawValue.trim().toLowerCase();
      if (!val) return 'Please enter a valid email address.';
      if (val.length < VALIDATION_CONSTRAINTS.email.minLength || val.length > VALIDATION_CONSTRAINTS.email.maxLength) {
        return 'Email address must be between 5 and 120 characters.';
      }
      if (!VALIDATION_CONSTRAINTS.email.pattern.test(val)) {
        return 'Enter a valid email address (for example, student@example.com).';
      }
      return undefined;
    }

    case 'phone': {
      const digits = normalizePhoneDigits(rawValue);
      if (!digits) return 'Please enter a 10-digit mobile or WhatsApp number.';
      if (digits.length !== 10) {
        return 'Mobile number must be exactly 10 digits.';
      }
      if (!VALIDATION_CONSTRAINTS.phone.pattern.test(digits)) {
        return 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
      }
      return undefined;
    }

    case 'currentSchool': {
      const val = collapseSpaces(rawValue);
      if (!val) return 'Please enter the student’s current school name.';
      if (val.length < VALIDATION_CONSTRAINTS.currentSchool.minLength) {
        return 'School name must be at least 2 characters.';
      }
      if (val.length > VALIDATION_CONSTRAINTS.currentSchool.maxLength) {
        return 'School name must not exceed 120 characters.';
      }
      if (!VALIDATION_CONSTRAINTS.currentSchool.pattern.test(val)) {
        return 'School name contains unsupported special characters.';
      }
      return undefined;
    }

    case 'currentClass': {
      if (!rawValue) return 'Please select the student’s current class.';
      if (!CURRENT_CLASS_OPTIONS.includes(rawValue as CurrentClassOption)) {
        return 'Please select a valid current class option.';
      }
      return undefined;
    }

    case 'examMode': {
      if (!rawValue) return 'Please choose either Online or Offline exam mode.';
      if (!EXAM_MODES.includes(rawValue as ExamModeOption)) {
        return 'Exam mode must be Online or Offline.';
      }
      return undefined;
    }

    case 'submissionDevice': {
      if (!SUBMISSION_DEVICES.includes(rawValue as SubmissionDeviceOption)) {
        return 'Please choose Mobile or Computer.';
      }
      return undefined;
    }
  }
}

export function validateForm(values: RegistrationFormValues): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const fields: RegistrationField[] = [
    'submissionDevice',
    'studentName',
    'parentName',
    'email',
    'phone',
    'currentSchool',
    'currentClass',
    'examMode',
  ];

  for (const field of fields) {
    const message = validateField(field, values[field]);
    if (message) {
      errors[field] = message;
    }
  }

  return errors;
}

export function generateRegistrationIdentifiers(): { docId: string; referenceId: string } {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }

  const referenceId = `GEST-2026-${code}`;
  const docId = `gest_2026_${code.toLowerCase()}_${Date.now().toString(36)}`;
  return { docId, referenceId };
}

export function formatWhatsAppMessage(record: SavedRegistration): string {
  const lines = [
    `*GEST 2026 — Student Registration*`,
    `${SCHOOL_NAME}`,
    ``,
    `*Reference ID:* ${record.referenceId}`,
    `*Examination:* ${EXAM_FULL_NAME} (${EXAM_SHORT_NAME})`,
    `*Applying For:* ${record.applyingClass}`,
    `*Exam Mode:* ${record.examMode} (${record.examFormat} Type)`,
    `*Subjects:* ${record.subjects.join(', ')}`,
    ``,
    `*Student Personal Details*`,
    `• Student Name: ${record.studentName}`,
    `• Parent / Guardian: ${record.parentName}`,
    `• Mobile / WhatsApp: +91 ${record.phone}`,
    `• Email Address: ${record.email}`,
    ``,
    `*Academic Details*`,
    `• Current School: ${record.currentSchool}`,
    `• Current Class: ${record.currentClass}`,
    ``,
    `Submitted on ${record.submittedAtDisplay}`,
  ];

  return lines.join('\n');
}

export function buildWhatsAppUrl(record: SavedRegistration): string {
  const text = encodeURIComponent(formatWhatsAppMessage(record));
  return `https://wa.me/${WHATSAPP_NUMBER_E164}?text=${text}`;
}
