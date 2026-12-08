import { useState } from 'react';
import { Check, CheckCircle2, Copy, MessageCircle, RotateCcw } from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatWhatsAppMessage,
  SavedRegistration,
  WHATSAPP_NUMBER_DISPLAY,
} from '../lib/validation';

interface ConfirmationSlipProps {
  record: SavedRegistration;
  onRegisterAnother: () => void;
}

export function ConfirmationSlip({ record, onRegisterAnother }: ConfirmationSlipProps) {
  const [copied, setCopied] = useState(false);

  const isMobileFlow = record.submissionDevice === 'Mobile';
  const whatsappUrl = buildWhatsAppUrl(record);
  const formattedMessage = formatWhatsAppMessage(record);

  const handleCopyMessage = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(formattedMessage);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = formattedMessage;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'absolute';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div id="register">
      {/* Confirmation Header */}
      <div className="pb-6 border-b border-[#E2DDD2]">
        <div className="flex items-center gap-2 text-[#15803D] text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>
            {isMobileFlow
              ? 'Registration Recorded — Ready for WhatsApp'
              : 'Registration Submitted to School Admin Panel'}
          </span>
        </div>
        <h2 className="mt-2 font-display text-2xl sm:text-[1.75rem] font-semibold text-[#102340]">
          {isMobileFlow ? 'Complete Submission on WhatsApp' : 'Registration Confirmed'}
        </h2>
        <p className="mt-2 text-sm text-[#525E70] leading-relaxed">
          {isMobileFlow
            ? 'Your GEST Class IX registration is saved. If WhatsApp did not open automatically, tap the button below to send your details to the admissions desk.'
            : 'Your GEST Class IX registration has been validated and sent directly to the Gurukul Senior Secondary School admissions panel. Please note your Reference ID below for future correspondence.'}
        </p>

        <div className="mt-5 p-4 rounded-lg bg-[#F8F6F1] border border-[#E2DDD2] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-[0.12em] text-[#525E70]">
            Registration Reference ID
          </span>
          <span className="font-mono text-base sm:text-lg font-semibold text-[#102340] tabular-nums-strict">
            {record.referenceId}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="mt-6 space-y-3">
        {isMobileFlow && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm sm:text-[15px] font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#15803D]"
          >
            <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Open WhatsApp ({WHATSAPP_NUMBER_DISPLAY})</span>
          </a>
        )}

        <div className={`grid grid-cols-1 ${isMobileFlow ? 'sm:grid-cols-2' : ''} gap-3`}>
          {isMobileFlow && (
            <button
              type="button"
              onClick={handleCopyMessage}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                  <span>Message Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Copy WhatsApp Text</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onRegisterAnother}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Register Another Student</span>
          </button>
        </div>
      </div>

      {/* Summary Slip */}
      <div className="mt-8 pt-6 border-t border-[#E2DDD2]">
        <h3 className="font-display text-lg font-semibold text-[#102340]">
          Submitted Registration Slip
        </h3>
        <dl className="mt-4 divide-y divide-[#EFECE4] text-sm">
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Student Name</dt>
            <dd className="col-span-2 font-medium text-[#102340]">{record.studentName}</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Parent / Guardian</dt>
            <dd className="col-span-2 font-medium text-[#102340]">{record.parentName}</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Email Address</dt>
            <dd className="col-span-2 font-medium text-[#102340] break-all">{record.email}</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Mobile / WhatsApp</dt>
            <dd className="col-span-2 font-mono font-medium text-[#102340] tabular-nums-strict">
              +91 {record.phone}
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Current School</dt>
            <dd className="col-span-2 font-medium text-[#102340]">{record.currentSchool}</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Current Grade</dt>
            <dd className="col-span-2 font-medium text-[#102340]">{record.currentClass}</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Applying For</dt>
            <dd className="col-span-2 font-medium text-[#102340]">
              {record.applyingClass} · GEST ({record.examFormat})
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Selected Mode</dt>
            <dd className="col-span-2 font-semibold text-[#936D20]">{record.examMode} Mode</dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Submitted Via</dt>
            <dd className="col-span-2 text-[#102340]">
              {isMobileFlow ? 'Mobile (WhatsApp + Database)' : 'Computer (School Admin Panel)'}
            </dd>
          </div>
          <div className="py-2.5 grid grid-cols-3 gap-4">
            <dt className="text-[#525E70]">Subjects</dt>
            <dd className="col-span-2 text-[#102340]">{record.subjects.join(' · ')}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
