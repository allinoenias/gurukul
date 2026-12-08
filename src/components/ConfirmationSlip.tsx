import { CheckCircle2, Download, Printer, RotateCcw } from 'lucide-react';
import { downloadAdmitCardPdf } from '../lib/admitCardPdf';
import { SavedRegistration } from '../lib/validation';
import { AdmitCard } from './AdmitCard';

interface ConfirmationSlipProps {
  record: SavedRegistration;
  onRegisterAnother: () => void;
}

export function ConfirmationSlip({ record, onRegisterAnother }: ConfirmationSlipProps) {
  const handleDownloadPdf = () => {
    downloadAdmitCardPdf(record);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div id="register" className="space-y-6">
      {/* Confirmation Header (hidden when printing so only Admit Card prints) */}
      <div className="print-hidden pb-6 border-b border-[#E2DDD2]">
        <div className="flex items-center gap-2 text-[#15803D] text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Registration Submitted</span>
        </div>
        <h2 className="mt-2 font-display text-2xl sm:text-[1.75rem] font-semibold text-[#102340]">
          Your GEST Admit Card is Ready
        </h2>
        <p className="mt-2 text-sm text-[#525E70] leading-relaxed">
          Your registration has been recorded successfully. Download your Admit Card as a PDF or print it to carry on examination day.
        </p>

        {/* Primary Admit Card Actions */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#102340] rounded-lg hover:bg-[#19345E] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B5892E]"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Download Admit Card (PDF)</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-[#102340] bg-[#F8F6F1] border border-[#D5CFC2] rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#B5892E]"
          >
            <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Print Admit Card</span>
          </button>
        </div>
      </div>

      {/* Live Printable Admit Card Preview */}
      <AdmitCard record={record} />

      {/* Register Another Student (hidden on print) */}
      <div className="print-hidden pt-2 flex justify-center">
        <button
          type="button"
          onClick={onRegisterAnother}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#525E70] hover:text-[#102340] transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Register Another Student</span>
        </button>
      </div>
    </div>
  );
}
