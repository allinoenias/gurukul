import { jsPDF } from 'jspdf';
import {
  EXAM_FULL_NAME,
  EXAM_SHORT_NAME,
  SavedRegistration,
  SCHOOL_ADDRESS,
  SCHOOL_NAME,
} from './validation';

export function downloadAdmitCardPdf(record: SavedRegistration): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180mm

  // Outer institutional border
  doc.setDrawColor(16, 35, 64); // Navy #102340
  doc.setLineWidth(0.6);
  doc.rect(margin - 3, margin - 3, contentWidth + 6, 244);

  doc.setDrawColor(181, 137, 46); // Gold #B5892E
  doc.setLineWidth(0.25);
  doc.rect(margin - 1.5, margin - 1.5, contentWidth + 3, 241);

  // Top Navy Header Banner
  const headerTop = margin;
  const headerHeight = 32;
  doc.setFillColor(16, 35, 64);
  doc.rect(margin, headerTop, contentWidth, headerHeight, 'F');

  // Gold bottom rule on header
  doc.setFillColor(181, 137, 46);
  doc.rect(margin, headerTop + headerHeight, contentWidth, 1.5, 'F');

  // Header typography
  doc.setTextColor(229, 201, 133); // Warm Gold
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(SCHOOL_NAME.toUpperCase(), pageWidth / 2, headerTop + 8.5, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.text(`${EXAM_SHORT_NAME} — ${EXAM_FULL_NAME}`, pageWidth / 2, headerTop + 17.5, {
    align: 'center',
  });

  doc.setTextColor(214, 223, 236);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(SCHOOL_ADDRESS, pageWidth / 2, headerTop + 23.5, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PROVISIONAL ADMIT CARD (CLASS IX)', pageWidth / 2, headerTop + 29.5, {
    align: 'center',
  });

  // Reference & Mode Strip
  let y = headerTop + headerHeight + 8;
  doc.setFillColor(248, 246, 241);
  doc.setDrawColor(226, 221, 210);
  doc.setLineWidth(0.3);
  doc.rect(margin, y, contentWidth, 16, 'FD');

  doc.setTextColor(82, 94, 112);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('ADMIT CARD / REFERENCE NO.', margin + 4, y + 5.5);
  doc.text('EXAMINATION MODE', margin + 72, y + 5.5);
  doc.text('REGISTERED ON', margin + 132, y + 5.5);

  doc.setTextColor(16, 35, 64);
  doc.setFont('courier', 'bold');
  doc.setFontSize(10.5);
  doc.text(record.referenceId, margin + 4, y + 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(147, 109, 32);
  doc.text(`${record.examMode} Mode (${record.examFormat})`, margin + 72, y + 12);

  doc.setTextColor(28, 36, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(record.submittedAtDisplay, margin + 132, y + 12);

  // Candidate Details Section + Uploaded Passport Photo
  y += 23;
  doc.setTextColor(16, 35, 64);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text('Candidate Details', margin, y);

  doc.setDrawColor(226, 221, 210);
  doc.line(margin, y + 2, margin + contentWidth, y + 2);

  const detailsTop = y + 7;
  const photoBoxWidth = 34;
  const photoBoxHeight = 42.5;
  const photoX = margin + contentWidth - photoBoxWidth;
  const labelWidth = 44;
  const valueMaxWidth = contentWidth - photoBoxWidth - labelWidth - 10;

  // Render uploaded student photo or fallback placeholder frame
  doc.setDrawColor(180, 173, 158);
  doc.setLineWidth(0.35);
  doc.rect(photoX, detailsTop, photoBoxWidth, photoBoxHeight);

  if (record.photoDataUrl && record.photoDataUrl.startsWith('data:image/')) {
    try {
      const format = record.photoDataUrl.includes('image/png') ? 'PNG' : 'JPEG';
      doc.addImage(
        record.photoDataUrl,
        format,
        photoX + 0.5,
        detailsTop + 0.5,
        photoBoxWidth - 1,
        photoBoxHeight - 1,
      );
    } catch {
      doc.setTextColor(107, 118, 134);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Candidate Photo', photoX + photoBoxWidth / 2, detailsTop + 22, { align: 'center' });
    }
  } else {
    doc.setTextColor(107, 118, 134);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Affix Recent', photoX + photoBoxWidth / 2, detailsTop + 17, { align: 'center' });
    doc.text('Passport Size', photoX + photoBoxWidth / 2, detailsTop + 21.5, { align: 'center' });
    doc.text('Photograph', photoX + photoBoxWidth / 2, detailsTop + 26, { align: 'center' });
  }

  const candidateRows: Array<[string, string]> = [
    ['Candidate Name', record.studentName],
    ['Parent / Guardian', record.parentName],
    ['Applying For', `${record.applyingClass} — ${EXAM_SHORT_NAME}`],
    ['Current School', record.currentSchool],
    ['Current Class', record.currentClass],
    ['Mobile Number', `+91 ${record.phone}`],
    ['Email Address', record.email],
  ];

  let rowY = detailsTop + 4;
  for (const [label, value] of candidateRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 94, 112);
    doc.text(`${label}:`, margin, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(16, 35, 64);
    const wrapped = doc.splitTextToSize(value, valueMaxWidth) as string[];
    doc.text(wrapped, margin + labelWidth, rowY);
    rowY += Math.max(7.5, wrapped.length * 4.5 + 3);
  }

  // Examination Details Section
  y = Math.max(rowY + 6, detailsTop + photoBoxHeight + 10);
  doc.setTextColor(16, 35, 64);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text('Examination Details', margin, y);
  doc.setDrawColor(226, 221, 210);
  doc.line(margin, y + 2, margin + contentWidth, y + 2);

  y += 8;
  const venueText =
    record.examMode === 'Offline'
      ? `${SCHOOL_NAME}, ${SCHOOL_ADDRESS}`
      : 'Remote Online Test (Exam link & login credentials will be sent to your registered email & mobile number)';

  const examRows: Array<[string, string]> = [
    ['Examination', `${EXAM_FULL_NAME} (${EXAM_SHORT_NAME}) — ${record.applyingClass}`],
    ['Question Format', `Multiple Choice Questions (${record.examFormat})`],
    ['Subjects Covered', record.subjects.join('  •  ')],
    ['Examination Mode', `${record.examMode} Mode`],
    [record.examMode === 'Offline' ? 'Examination Venue' : 'Access Mode', venueText],
  ];

  for (const [label, value] of examRows) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 94, 112);
    doc.text(`${label}:`, margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(16, 35, 64);
    const wrapped = doc.splitTextToSize(value, contentWidth - labelWidth - 2) as string[];
    doc.text(wrapped, margin + labelWidth, y);
    y += Math.max(7, wrapped.length * 4.5 + 2.5);
  }

  // Important Instructions
  y += 6;
  doc.setFillColor(248, 246, 241);
  doc.setDrawColor(226, 221, 210);
  const instructions = [
    '1. The candidate must bring a printed copy of this Admit Card on the day of the examination (for Offline Mode).',
    '2. The candidate must also carry a valid School Identity Card or Government Photo ID for verification.',
    '3. Examination date, reporting time, and seat or online test login instructions will be communicated to the registered email and phone number.',
  ];

  const boxHeight = 32;
  doc.rect(margin, y, contentWidth, boxHeight, 'FD');

  doc.setTextColor(16, 35, 64);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('IMPORTANT INSTRUCTIONS FOR CANDIDATES', margin + 4, y + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(58, 69, 86);
  let instY = y + 12;
  for (const line of instructions) {
    const wrapped = doc.splitTextToSize(line, contentWidth - 8) as string[];
    doc.text(wrapped, margin + 4, instY);
    instY += wrapped.length * 4 + 1.5;
  }

  // Candidate's Signature only (Invigilator and Controller signatures omitted per school requirement)
  const sigY = 238;
  doc.setDrawColor(140, 148, 163);
  doc.setLineWidth(0.3);
  doc.line(margin + contentWidth - 52, sigY, margin + contentWidth - 4, sigY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(82, 94, 112);
  doc.text("Candidate's Signature", margin + contentWidth - 28, sigY + 4.5, { align: 'center' });

  doc.save(`GEST-Admit-Card-${record.referenceId}.pdf`);
}
