import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { CurrencyCode, Transaction } from './types';
import { formatCurrency, formatDate } from './finance';

export interface ExportTxRow extends Transaction {
  person_name?: string;
}

export function exportStatementPDF(params: {
  title: string;
  subtitle: string;
  currency: CurrencyCode | 'ALL';
  rows: ExportTxRow[];
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  numberFormat: 'en-US' | 'en-IN';
}) {
  const doc = new jsPDF();

  // Ledgerly Brand Header
  doc.setFillColor(20, 37, 31); // #14251F
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(163, 230, 189); // #A3E6BD
  doc.setFontSize(18);
  doc.text('Ledgerly', 14, 14);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9);
  doc.text('Every Loan. Every Payment. Every Detail.', 14, 21);

  doc.setTextColor(25, 35, 30);
  doc.setFontSize(13);
  doc.text(params.title, 14, 38);
  doc.setFontSize(9);
  doc.setTextColor(120, 132, 125);
  doc.text(params.subtitle, 14, 44);

  autoTable(doc, {
    startY: 50,
    head: [['Date', 'Person', 'Type', 'Currency', 'Amount', 'Description']],
    body: params.rows.map((r) => [
      formatDate(r.transaction_date, params.dateFormat),
      r.person_name ?? '—',
      r.transaction_type === 'GIVEN' ? 'Money Given' : 'Money Received',
      r.currency_code,
      formatCurrency(r.amount, r.currency_code, params.numberFormat),
      r.description ?? '—',
    ]),
    headStyles: {
      fillColor: [20, 37, 31],
      textColor: [163, 230, 189],
    },
    styles: {
      fontSize: 8.5,
    },
  });

  const filename = `ledgerly-statement-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}

export function exportStatementExcel(params: {
  title: string;
  rows: ExportTxRow[];
  dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
}) {
  const sheetData = params.rows.map((r) => ({
    Date: formatDate(r.transaction_date, params.dateFormat),
    Person: r.person_name ?? '—',
    Type: r.transaction_type === 'GIVEN' ? 'Money Given' : 'Money Received',
    Currency: r.currency_code,
    Amount: r.amount,
    Description: r.description ?? '',
    Notes: r.notes ?? '',
  }));

  const ws = XLSX.utils.json_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Statement');
  const filename = `ledgerly-statement-${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, filename);
}
