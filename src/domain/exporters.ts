import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const data = [headers, ...rows.map((r) => r.map((v) => v ?? ''))];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, safeName);
}

export function exportPdf(params: {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
  footerNote?: string;
}): void {
  const doc = new jsPDF({ orientation: params.headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(37, 38, 48); // graphite-900
  doc.text(`LEO CableCast — ${params.title}`, 14, 16);

  if (params.subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(108, 112, 135);
    doc.text(params.subtitle, 14, 22);
  }

  autoTable(doc, {
    startY: params.subtitle ? 27 : 22,
    head: [params.headers],
    body: params.rows.map((r) => r.map((v) => String(v ?? ''))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [124, 58, 237], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 246, 248] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 40;
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 130);
  doc.text(
    params.footerNote ?? 'DEMO DOCUMENT — Generated locally by LEO CableCast (Powered by Legendary One). Not an official tax/utility record.',
    14,
    Math.min(finalY + 8, doc.internal.pageSize.getHeight() - 10)
  );

  const safeName = params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`;
  doc.save(safeName);
}

export async function parseSpreadsheetFile(file: File): Promise<{ headers: string[]; rows: Array<Record<string, string>> }> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return { headers: [], rows: [] };
  const sheet = wb.Sheets[firstSheet];
  const matrix = XLSX.utils.sheet_to_json<Array<unknown>>(sheet, { header: 1, defval: '' });
  if (matrix.length === 0) return { headers: [], rows: [] };

  const headers = matrix[0].map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`);
  const rows = matrix
    .slice(1)
    .filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''))
    .map((r) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = String(r[idx] ?? '').trim();
      });
      return obj;
    });

  return { headers, rows };
}
