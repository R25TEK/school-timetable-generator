import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DAYS } from './constants';

/**
 * Export timetable entries as CSV.
 * WHY: BOM prefix so Excel opens UTF-8 correctly. No server needed.
 */
export function exportCSV(entries, mode, filterName) {
  const header = 'Day,Period,Class,Subject,Teacher,Room';
  const rows = entries.map((e) => [
    DAYS[e.day_of_week - 1],
    e.period_number,
    e.class_name,
    `${e.subject_name} (${e.subject_code})`,
    e.teacher_name,
    e.room_name,
  ].join(','));

  const blob = new Blob(
    ['﻿' + [header, ...rows].join('\n')],
    { type: 'text/csv;charset=utf-8;' }
  );
  downloadBlob(blob, `timetable-${mode}${filterName ? '-' + filterName : ''}.csv`);
}

/**
 * Export timetable entries as PDF (landscape, auto-table).
 * WHY: jsPDF + autoTable handles column widths and page breaks automatically.
 * Landscape fits 5 day columns comfortably.
 */
export function exportPDF(entries, mode, filterName) {
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFontSize(14);
  doc.text(`Timetable — ${filterName || mode}`, 14, 12);

  autoTable(doc, {
    head: [['Day', 'Period', 'Class', 'Subject', 'Teacher', 'Room']],
    body: entries.map((e) => [
      DAYS[e.day_of_week - 1],
      e.period_number,
      e.class_name,
      `${e.subject_name} (${e.subject_code})`,
      e.teacher_name,
      e.room_name,
    ]),
    startY: 18,
    styles: { fontSize: 9 },
    headStyles: { fillColor: [55, 65, 81] },
  });

  doc.save(`timetable-${mode}${filterName ? '-' + filterName : ''}.pdf`);
}

/**
 * Trigger browser print dialog with print-friendly CSS.
 * The print styles in index.css hide nav/buttons and fit the grid to one page.
 */
export function printView() {
  window.print();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
