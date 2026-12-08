import { FormEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Globe,
  Loader2,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { submitGestRegistration } from '../lib/registrations';
import {
  APPLYING_CLASS,
  buildWhatsAppUrl,
  createInitialFormValues,
  CURRENT_CLASS_OPTIONS,
  CurrentClassOption,
  EXAM_FORMAT,
  ExamModeOption,
  GEST_SUBJECTS,
  normalizePhoneDigits,
  RegistrationErrors,
  RegistrationField,
  RegistrationFormValues,
  SavedRegistration,
  SubmissionDeviceOption,
  VALIDATION_CONSTRAINTS,
  validateField,
  validateForm,
  WHATSAPP_NUMBER_DISPLAY,
} from '../lib/validation';

interface RegistrationFormProps {
  onSuccess: (record: SavedRegistration) => void;
}

export function RegistrationForm({ onSuccess }: RegistrationFormProps) {
  const [values, setValues] = useState<RegistrationFormValues>(() => createInitialFormValues());
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [touched, setTouched] = useState<Partial<Record<RegistrationField, boolean>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const formRef = useRef<HTMLFormElement>(null);

  const handleFieldChange = (field: RegistrationField, nextValue: string) => {
    const formattedValue = field === 'phone' ? normalizePhoneDigits(nextValue) : nextValue;
    setValues((prev) => ({ ...prev, [field]: formattedValue }));
    setSubmitError(null);

    if (touched[field] || errors[field]) {
      const errorMsg = validateField(field, formattedValue);
      setErrors((prev) => ({ ...prev, [field]: errorMsg }));
    }
  };

  const handleFieldBlur = (field: RegistrationField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const errorMsg = validateField(field, values[field]);
    setErrors((prev) => ({ ...prev, [field]: errorMsg }));
  };

  const handleModeSelect = (mode: ExamModeOption) => {
    setValues((prev) => ({ ...prev, examMode: mode }));
    setTouched((prev) => ({ ...prev, examMode: true }));
    setErrors((prev) => ({ ...prev, examMode: undefined }));
    setSubmitError(null);
  };

  const handleDeviceSelect = (device: SubmissionDeviceOption) => {
    setValues((prev) => ({ ...prev, submissionDevice: device }));
    setTouched((prev) => ({ ...prev, submissionDevice: true }));
    setErrors((prev) => ({ ...prev, submissionDevice: undefined }));
    setSubmitError(null);
  };

  const focusFirstError = (validationErrors: RegistrationErrors) => {
    const fieldOrder: RegistrationField[] = [
      'studentName',
      'parentName',
      'email',
      'phone',
      'currentSchool',
      'currentClass',
      'examMode',
    ];
    const firstKey = fieldOrder.find((key) => Boolean(validationErrors[key]));
    if (!firstKey || !formRef.current) return;

    const target = formRef.current.querySelector<HTMLElement>(`[name="${firstKey}"]`);
    target?.focus();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const validationErrors = validateForm(values);
    setTouched({
      submissionDevice: true,
      studentName: true,
      parentName: true,
      email: true,
      phone: true,
      currentSchool: true,
      currentClass: true,
      examMode: true,
    });
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      focusFirstError(validationErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const savedRecord = await submitGestRegistration(values);

      if (savedRecord.submissionDevice === 'Mobile') {
        const whatsappLink = document.createElement('a');
        whatsappLink.href = buildWhatsAppUrl(savedRecord);
        whatsappLink.target = '_blank';
        whatsappLink.rel = 'noopener noreferrer';
        document.body.appendChild(whatsappLink);
        whatsappLink.click();
        document.body.removeChild(whatsappLink);
      }

      onSuccess(savedRecord);
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      if (rawMessage.includes('Quota exceeded')) {
        setSubmitError(
          'The registration database has temporarily reached its daily capacity. Please try again later or contact the school admissions desk directly.',
        );
      } else {
        setSubmitError(
          'We could not save your registration right now. Please check your internet connection and verify all fields before trying again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBaseClass =
    'mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm sm:text-[15px] text-[#1C2430] placeholder:text-[#8A94A3] transition-colors focus:outline-none focus:ring-2';

  const getInputStateClass = (field: RegistrationField) =>
    errors[field]
      ? 'border-red-600 focus:border-red-600 focus:ring-red-600/15'
      : 'border-[#D5CFC2] hover:border-[#B5AD9D] focus:border-[#102340] focus:ring-[#B5892E]/25';

  return (
    <div id="register">
      {submitError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-sm text-red-900 leading-relaxed">{submitError}</p>
        </div>
      )}

      <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-7">
        {/* Device Selection: Mobile (WhatsApp) vs Computer (Direct Admin Panel) */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-[#1C2430]">
            Are you registering from a Mobile phone or a Computer?
          </legend>
          <div
            role="radiogroup"
            aria-label="Registration device"
            className="grid grid-cols-2 gap-3"
          >
            <button
              type="button"
              role="radio"
              aria-checked={values.submissionDevice === 'Mobile'}
              onClick={() => handleDeviceSelect('Mobile')}
              className={`flex items-center justify-between gap-2 px-4 py-3 rounded-lg border text-left transition-all cursor-pointer ${
                values.submissionDevice === 'Mobile'
                  ? 'border-[#B5892E] bg-[#FDFBF6] ring-1 ring-[#B5892E]'
                  : 'border-[#D5CFC2] bg-white hover:border-[#102340]/45'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Smartphone
                  className={`w-4 h-4 shrink-0 ${
                    values.submissionDevice === 'Mobile' ? 'text-[#936D20]' : 'text-[#525E70]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#102340] truncate">Mobile</div>
                  <div className="text-[11px] text-[#525E70] truncate">Submits via WhatsApp</div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  values.submissionDevice === 'Mobile'
                    ? 'bg-[#102340] border-[#102340] text-white'
                    : 'border-[#C5BEB0] bg-white'
                }`}
              >
                {values.submissionDevice === 'Mobile' && <Check className="w-2.5 h-2.5" />}
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={values.submissionDevice === 'Computer'}
              onClick={() => handleDeviceSelect('Computer')}
              className={`flex items-center justify-between gap-2 px-4 py-3 rounded-lg border text-left transition-all cursor-pointer ${
                values.submissionDevice === 'Computer'
                  ? 'border-[#B5892E] bg-[#FDFBF6] ring-1 ring-[#B5892E]'
                  : 'border-[#D5CFC2] bg-white hover:border-[#102340]/45'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Monitor
                  className={`w-4 h-4 shrink-0 ${
                    values.submissionDevice === 'Computer' ? 'text-[#936D20]' : 'text-[#525E70]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#102340] truncate">Computer</div>
                  <div className="text-[11px] text-[#525E70] truncate">Direct to school portal</div>
                </div>
              </div>
              <span
                aria-hidden="true"
                className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                  values.submissionDevice === 'Computer'
                    ? 'bg-[#102340] border-[#102340] text-white'
                    : 'border-[#C5BEB0] bg-white'
                }`}
              >
                {values.submissionDevice === 'Computer' && <Check className="w-2.5 h-2.5" />}
              </span>
            </button>
          </div>
        </fieldset>

        {/* Section 01: Student Personal Details */}
        <fieldset className="space-y-5">
          <legend className="w-full pb-2 border-b border-[#EFECE4] flex items-baseline gap-2.5">
            <span className="font-mono text-xs font-medium text-[#936D20] tabular-nums-strict">
              01.
            </span>
            <span className="font-display text-lg font-semibold text-[#102340]">
              Student Personal Details
            </span>
          </legend>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="studentName" className="block text-sm font-medium text-[#1C2430]">
                Student Full Name <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="studentName"
                name="studentName"
                type="text"
                autoComplete="name"
                required
                maxLength={VALIDATION_CONSTRAINTS.studentName.maxLength}
                value={values.studentName}
                onChange={(e) => handleFieldChange('studentName', e.target.value)}
                onBlur={() => handleFieldBlur('studentName')}
                aria-invalid={Boolean(errors.studentName)}
                aria-describedby={errors.studentName ? 'studentName-error' : undefined}
                placeholder="e.g. Aarav Borah"
                className={`${inputBaseClass} ${getInputStateClass('studentName')}`}
              />
              {errors.studentName && (
                <p
                  id="studentName-error"
                  className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.studentName}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="parentName" className="block text-sm font-medium text-[#1C2430]">
                Parent / Guardian Name <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="parentName"
                name="parentName"
                type="text"
                required
                maxLength={VALIDATION_CONSTRAINTS.parentName.maxLength}
                value={values.parentName}
                onChange={(e) => handleFieldChange('parentName', e.target.value)}
                onBlur={() => handleFieldBlur('parentName')}
                aria-invalid={Boolean(errors.parentName)}
                aria-describedby={errors.parentName ? 'parentName-error' : undefined}
                placeholder="e.g. Pranab Borah"
                className={`${inputBaseClass} ${getInputStateClass('parentName')}`}
              />
              {errors.parentName && (
                <p
                  id="parentName-error"
                  className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.parentName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#1C2430]">
                Email Address <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={VALIDATION_CONSTRAINTS.email.maxLength}
                value={values.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                onBlur={() => handleFieldBlur('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
                placeholder="student@example.com"
                className={`${inputBaseClass} ${getInputStateClass('email')}`}
              />
              {errors.email && (
                <p id="email-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-[#1C2430]">
                Mobile / WhatsApp Number <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <div className="mt-1.5 flex rounded-lg">
                <span
                  aria-hidden="true"
                  className="inline-flex items-center px-3 rounded-l-lg border border-r-0 border-[#D5CFC2] bg-[#F8F6F1] font-mono text-sm text-[#525E70] tabular-nums-strict select-none"
                >
                  +91
                </span>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  maxLength={10}
                  value={values.phone}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  onBlur={() => handleFieldBlur('phone')}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'phone-error' : undefined}
                  placeholder="9864012345"
                  className={`w-full rounded-r-lg border bg-white px-3.5 py-2.5 text-sm sm:text-[15px] font-mono tabular-nums-strict text-[#1C2430] placeholder:font-sans placeholder:text-[#8A94A3] transition-colors focus:outline-none focus:ring-2 ${getInputStateClass('phone')}`}
                />
              </div>
              {errors.phone && (
                <p id="phone-error" className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.phone}</span>
                </p>
              )}
            </div>
          </div>
        </fieldset>

        {/* Section 02: Academic & Grade Level */}
        <fieldset className="space-y-5">
          <legend className="w-full pb-2 border-b border-[#EFECE4] flex items-baseline gap-2.5">
            <span className="font-mono text-xs font-medium text-[#936D20] tabular-nums-strict">
              02.
            </span>
            <span className="font-display text-lg font-semibold text-[#102340]">
              Academic &amp; Grade Level
            </span>
          </legend>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] text-sm">
            <span className="text-[#525E70]">Applying For Examination</span>
            <span className="font-semibold text-[#102340]">
              {APPLYING_CLASS} · GEST Scholarship Test ({EXAM_FORMAT})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="currentSchool" className="block text-sm font-medium text-[#1C2430]">
                Current School Name <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <input
                id="currentSchool"
                name="currentSchool"
                type="text"
                required
                maxLength={VALIDATION_CONSTRAINTS.currentSchool.maxLength}
                value={values.currentSchool}
                onChange={(e) => handleFieldChange('currentSchool', e.target.value)}
                onBlur={() => handleFieldBlur('currentSchool')}
                aria-invalid={Boolean(errors.currentSchool)}
                aria-describedby={errors.currentSchool ? 'currentSchool-error' : undefined}
                placeholder="e.g. St. Xavier's High School, Dibrugarh"
                className={`${inputBaseClass} ${getInputStateClass('currentSchool')}`}
              />
              {errors.currentSchool && (
                <p
                  id="currentSchool-error"
                  className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.currentSchool}</span>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="currentClass" className="block text-sm font-medium text-[#1C2430]">
                Current Class / Grade <span className="text-red-700" aria-hidden="true">*</span>
              </label>
              <select
                id="currentClass"
                name="currentClass"
                required
                value={values.currentClass}
                onChange={(e) =>
                  handleFieldChange('currentClass', e.target.value as CurrentClassOption | '')
                }
                onBlur={() => handleFieldBlur('currentClass')}
                aria-invalid={Boolean(errors.currentClass)}
                aria-describedby={errors.currentClass ? 'currentClass-error' : undefined}
                className={`${inputBaseClass} ${getInputStateClass('currentClass')} cursor-pointer`}
              >
                <option value="">Select current grade level</option>
                {CURRENT_CLASS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              {errors.currentClass && (
                <p
                  id="currentClass-error"
                  className="mt-1.5 flex items-start gap-1.5 text-xs text-red-700"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errors.currentClass}</span>
                </p>
              )}
            </div>
          </div>
        </fieldset>

        {/* Section 03: Examination Mode */}
        <fieldset className="space-y-4">
          <legend className="w-full pb-2 border-b border-[#EFECE4] flex items-baseline gap-2.5">
            <span className="font-mono text-xs font-medium text-[#936D20] tabular-nums-strict">
              03.
            </span>
            <span className="font-display text-lg font-semibold text-[#102340]">
              Examination Mode
            </span>
          </legend>

          <div
            role="radiogroup"
            aria-label="Preferred examination mode"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <label
              className={`relative flex flex-col justify-between p-4 rounded-lg border cursor-pointer transition-all ${
                values.examMode === 'Offline'
                  ? 'border-[#B5892E] bg-[#FDFBF6] ring-1 ring-[#B5892E]'
                  : 'border-[#D5CFC2] bg-white hover:border-[#102340]/50'
              }`}
            >
              <input
                type="radio"
                name="examMode"
                value="Offline"
                checked={values.examMode === 'Offline'}
                onChange={() => handleModeSelect('Offline')}
                className="sr-only"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Building2
                    className={`w-4 h-4 shrink-0 ${
                      values.examMode === 'Offline' ? 'text-[#936D20]' : 'text-[#525E70]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[#102340]">Offline Mode</span>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    values.examMode === 'Offline'
                      ? 'bg-[#102340] border-[#102340] text-white'
                      : 'border-[#C5BEB0] bg-white'
                  }`}
                >
                  {values.examMode === 'Offline' && <Check className="w-3 h-3" />}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#525E70] leading-relaxed">
                On-campus MCQ exam at Gurukul Senior Secondary School, Dibrugarh.
              </p>
            </label>

            <label
              className={`relative flex flex-col justify-between p-4 rounded-lg border cursor-pointer transition-all ${
                values.examMode === 'Online'
                  ? 'border-[#B5892E] bg-[#FDFBF6] ring-1 ring-[#B5892E]'
                  : 'border-[#D5CFC2] bg-white hover:border-[#102340]/50'
              }`}
            >
              <input
                type="radio"
                name="examMode"
                value="Online"
                checked={values.examMode === 'Online'}
                onChange={() => handleModeSelect('Online')}
                className="sr-only"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Globe
                    className={`w-4 h-4 shrink-0 ${
                      values.examMode === 'Online' ? 'text-[#936D20]' : 'text-[#525E70]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[#102340]">Online Mode</span>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    values.examMode === 'Online'
                      ? 'bg-[#102340] border-[#102340] text-white'
                      : 'border-[#C5BEB0] bg-white'
                  }`}
                >
                  {values.examMode === 'Online' && <Check className="w-3 h-3" />}
                </span>
              </div>
              <p className="mt-2.5 text-xs text-[#525E70] leading-relaxed">
                Remote MCQ test from home via secure link sent to your WhatsApp &amp; email.
              </p>
            </label>
          </div>

          {errors.examMode && (
            <p className="flex items-start gap-1.5 text-xs text-red-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errors.examMode}</span>
            </p>
          )}

          <p className="pt-1 text-xs text-[#525E70]">
            Included MCQ subjects:{' '}
            <span className="text-[#102340] font-medium">
              {GEST_SUBJECTS.join(' · ')}
            </span>
          </p>
        </fieldset>

        {/* Submit Action */}
        <div className="pt-4 border-t border-[#E2DDD2] space-y-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-[15px] font-semibold text-white bg-[#102340] rounded-lg hover:bg-[#19345E] disabled:opacity-65 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B5892E]"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Submitting…</span>
              </>
            ) : (
              <span>Submit</span>
            )}
          </button>

          {values.submissionDevice === 'Mobile' ? (
            <p className="text-xs text-[#525E70] text-center">
              Submitting saves your entry and opens WhatsApp to{' '}
              <span className="font-mono text-[#102340] tabular-nums-strict">
                {WHATSAPP_NUMBER_DISPLAY}
              </span>
              .
            </p>
          ) : (
            <p className="text-xs text-[#525E70] text-center">
              Submitting sends your registration directly to the Gurukul Senior Secondary School admin portal—no WhatsApp required.
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
