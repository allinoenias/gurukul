import { useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ConfirmationSlip } from './components/ConfirmationSlip';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RegistrationForm } from './components/RegistrationForm';
import {
  APPLYING_CLASS,
  EXAM_FORMAT,
  EXAM_FULL_NAME,
  EXAM_SHORT_NAME,
  GEST_SUBJECTS,
  SavedRegistration,
  SCHOOL_NAME,
  WHATSAPP_NUMBER_DISPLAY,
} from './lib/validation';

export default function App() {
  const [view, setView] = useState<'form' | 'admin'>('form');
  const [savedRegistration, setSavedRegistration] = useState<SavedRegistration | null>(null);

  const handleRegistrationSuccess = (record: SavedRegistration) => {
    setSavedRegistration(record);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRegisterAnother = () => {
    setSavedRegistration(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdmin = () => {
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToForm = () => {
    setView('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F8F6F1] text-[#1C2430] py-6 px-4 sm:py-10 sm:px-6 flex flex-col items-center justify-center">
        {view === 'admin' ? (
          <AdminPanel onBack={handleBackToForm} />
        ) : (
          <>
            <main className="w-full max-w-2xl bg-white border border-[#E2DDD2] rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(16,35,64,0.06)]">
              {/* Official Form Masthead Strip */}
              <div className="bg-[#102340] px-6 py-6 sm:px-8 sm:py-7 border-b-[3px] border-[#B5892E]">
                <p className="text-xs font-medium tracking-[0.14em] text-[#E5C985]">
                  {SCHOOL_NAME}
                </p>
                <h1 className="mt-1.5 font-display text-2xl sm:text-[1.85rem] font-semibold leading-tight text-white [text-wrap:balance]">
                  {EXAM_SHORT_NAME} — {EXAM_FULL_NAME}
                </h1>
                <p className="mt-2.5 text-xs sm:text-sm text-[#D6DFEC] leading-relaxed">
                  {APPLYING_CLASS} Registration{' '}
                  <span aria-hidden="true" className="text-[#B5892E] mx-1">·</span> {EXAM_FORMAT} Type{' '}
                  <span aria-hidden="true" className="text-[#B5892E] mx-1">·</span>{' '}
                  {GEST_SUBJECTS.join(', ')}
                </p>
              </div>

              {/* Form or Confirmation Body */}
              <div className="p-6 sm:p-8">
                {savedRegistration ? (
                  <ConfirmationSlip
                    record={savedRegistration}
                    onRegisterAnother={handleRegisterAnother}
                  />
                ) : (
                  <RegistrationForm onSuccess={handleRegistrationSuccess} />
                )}
              </div>
            </main>

            <p className="mt-5 text-xs text-[#6B7686] text-center flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
              <span>{SCHOOL_NAME}</span>
              <span aria-hidden="true">·</span>
              <span>
                WhatsApp:{' '}
                <span className="font-mono text-[#102340] tabular-nums-strict">
                  {WHATSAPP_NUMBER_DISPLAY}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleOpenAdmin}
                className="font-medium text-[#102340] hover:underline underline-offset-4 decoration-[#B5892E] cursor-pointer"
              >
                Admin Panel
              </button>
            </p>
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}
