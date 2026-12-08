import {
  EXAM_FULL_NAME,
  EXAM_SHORT_NAME,
  SavedRegistration,
  SCHOOL_ADDRESS,
  SCHOOL_NAME,
} from '../lib/validation';

interface AdmitCardProps {
  record: SavedRegistration;
}

export function AdmitCard({ record }: AdmitCardProps) {
  const isOffline = record.examMode === 'Offline';

  return (
    <section
      aria-label="Provisional GEST Admit Card"
      className="admit-card-printable border border-[#102340]/30 rounded-lg overflow-hidden bg-white"
    >
      {/* Admit Card Institutional Header */}
      <div className="bg-[#102340] px-5 py-4 text-center border-b-2 border-[#B5892E]">
        <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#E5C985]">
          {SCHOOL_NAME}
        </p>
        <h3 className="mt-1 font-display text-lg sm:text-xl font-semibold text-white">
          {EXAM_SHORT_NAME} — {EXAM_FULL_NAME}
        </h3>
        <p className="mt-0.5 text-[11px] text-[#D6DFEC]">{SCHOOL_ADDRESS}</p>
        <p className="mt-2 text-xs font-semibold tracking-[0.12em] uppercase text-white">
          Provisional Admit Card · {record.applyingClass}
        </p>
      </div>

      {/* Reference & Exam Mode Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E2DDD2] border-b border-[#E2DDD2] bg-[#FAF8F4] text-xs">
        <div className="px-4 py-3">
          <div className="text-[10px] font-medium uppercase tracking-wider text-[#525E70]">
            Admit Card / Ref No.
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-[#102340] tabular-nums-strict">
            {record.referenceId}
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-medium uppercase tracking-wider text-[#525E70]">
            Examination Mode
          </div>
          <div className="mt-0.5 font-semibold text-[#936D20]">
            {record.examMode} Mode ({record.examFormat})
          </div>
        </div>
        <div className="px-4 py-3">
          <div className="text-[10px] font-medium uppercase tracking-wider text-[#525E70]">
            Registered On
          </div>
          <div className="mt-0.5 font-medium text-[#102340]">{record.submittedAtDisplay}</div>
        </div>
      </div>

      {/* Candidate Details + Uploaded Passport Photo */}
      <div className="p-5 space-y-5">
        <div className="flex flex-col-reverse sm:flex-row gap-5 justify-between">
          <dl className="flex-1 divide-y divide-[#EFECE4] text-xs sm:text-sm">
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Candidate Name</dt>
              <dd className="col-span-2 font-semibold text-[#102340]">{record.studentName}</dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Parent / Guardian</dt>
              <dd className="col-span-2 font-medium text-[#102340]">{record.parentName}</dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Applying For</dt>
              <dd className="col-span-2 font-medium text-[#102340]">
                {record.applyingClass} · {EXAM_SHORT_NAME} ({record.examFormat})
              </dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Current School</dt>
              <dd className="col-span-2 font-medium text-[#102340]">{record.currentSchool}</dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Current Class</dt>
              <dd className="col-span-2 font-medium text-[#102340]">{record.currentClass}</dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Mobile Number</dt>
              <dd className="col-span-2 font-mono font-medium text-[#102340] tabular-nums-strict">
                +91 {record.phone}
              </dd>
            </div>
            <div className="py-2 grid grid-cols-3 gap-3">
              <dt className="text-[#525E70]">Email</dt>
              <dd className="col-span-2 font-medium text-[#102340] break-all">{record.email}</dd>
            </div>
          </dl>

          {/* Uploaded Student Passport Photograph */}
          <div className="w-28 h-36 sm:w-32 sm:h-40 shrink-0 self-start border border-[#C5BEB0] rounded overflow-hidden bg-[#FAF8F4] flex items-center justify-center">
            {record.photoDataUrl ? (
              <img
                src={record.photoDataUrl}
                alt={`Passport photograph of ${record.studentName}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="p-2 text-center text-[10px] font-medium text-[#6B7686] leading-snug">
                Passport Size Photograph
              </span>
            )}
          </div>
        </div>

        {/* Subjects & Venue */}
        <div className="pt-4 border-t border-[#E2DDD2] space-y-2 text-xs sm:text-sm">
          <div>
            <span className="text-[#525E70] font-medium">Subjects ({record.examFormat}): </span>
            <span className="text-[#102340] font-medium">{record.subjects.join(' · ')}</span>
          </div>
          <div>
            <span className="text-[#525E70] font-medium">
              {isOffline ? 'Examination Venue: ' : 'Online Access: '}
            </span>
            <span className="text-[#102340]">
              {isOffline
                ? `${SCHOOL_NAME}, ${SCHOOL_ADDRESS}`
                : 'Remote Online Test (Exam link & credentials will be sent to your registered email & mobile number)'}
            </span>
          </div>
        </div>

        {/* Candidate Instructions */}
        <div className="p-3.5 rounded bg-[#FAF8F4] border border-[#E2DDD2] text-[11px] text-[#525E70] space-y-1 leading-relaxed">
          <p className="font-semibold text-[#102340]">Important Instructions</p>
          <p>
            1. The candidate must bring a printed copy of this Admit Card on the day of the examination (for Offline Mode).
          </p>
          <p>
            2. The candidate must also carry a valid School ID card or Government Photo ID for verification.
          </p>
          <p>
            3. Exam date, reporting time, and seat or online test login instructions will be shared via your registered email and mobile number.
          </p>
        </div>

        {/* Candidate Signature Only */}
        <div className="pt-8 flex justify-end">
          <div className="w-44 pt-2 border-t border-[#C5BEB0] text-center text-[11px] text-[#525E70]">
            Candidate&apos;s Signature
          </div>
        </div>
      </div>
    </section>
  );
}
