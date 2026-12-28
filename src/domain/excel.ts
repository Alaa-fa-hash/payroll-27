import * as XLSX from 'xlsx-js-style';
import {monthLabel} from './format';
import type {MonthResult} from './types';

type Cell = {v: string | number; s?: object};
type Row = Cell[];

const FONT = 'Arial';
const NAVY = '17365D';
const HEADER = '0D5267';
const BEIGE = 'F3E6C8';
const BORDER = 'C7DCE2';
const MONEY = '#,##0;[Red]-#,##0;–';

const thin = {style: 'thin', color: {rgb: BORDER}};
const border = {top: thin, bottom: thin, left: thin, right: thin};
const headerStyle = {
  font: {name: FONT, sz: 11, bold: true, color: {rgb: BEIGE}},
  fill: {patternType: 'solid', fgColor: {rgb: HEADER}},
  alignment: {horizontal: 'center', vertical: 'center', wrapText: true, readingOrder: 2},
  border,
};
const textStyle = (bold = false): object => ({
  font: {name: FONT, sz: 10, bold, color: {rgb: NAVY}},
  alignment: {horizontal: 'right', vertical: 'center', wrapText: true, readingOrder: 2},
  border,
});
const moneyStyle = (bold = false): object => ({
  font: {name: FONT, sz: 10, bold, color: {rgb: NAVY}},
  alignment: {horizontal: 'left', vertical: 'center', readingOrder: 2},
  border,
  numFmt: MONEY,
});
const titleStyle: object = {
  font: {name: FONT, sz: 14, bold: true, color: {rgb: BEIGE}},
  fill: {patternType: 'solid', fgColor: {rgb: HEADER}},
  alignment: {horizontal: 'center', vertical: 'center', readingOrder: 2},
};

const newSheet = (title: string, cols: number): XLSX.WorkSheet => {
  const ws: XLSX.WorkSheet = {};
  ws['!cols'] = Array.from({length: cols}, () => ({wch: 18}));
  ws['!rows'] = [];
  return ws;
};

const put = (ws: XLSX.WorkSheet, r: number, c: number, cell: Cell) => {
  ws[XLSX.utils.encode_cell({r, c})] = {v: cell.v, t: typeof cell.v === 'number' ? 'n' : 's', s: cell.s};
};

const addTitle = (ws: XLSX.WorkSheet, text: string, cols: number) => {
  put(ws, 0, 0, {v: text, s: titleStyle});
  ws['!merges'] = [{s: {r: 0, c: 0}, e: {r: 0, c: cols - 1}}];
  ws['!rows'] = [{hpt: 28}];
};

const finish = (ws: XLSX.WorkSheet, rows: number, cols: number) => {
  ws['!ref'] = XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: Math.max(rows - 1, 0), c: cols - 1}});
  ws['!cols'] = ws['!cols']!.map((c, i) => ({wch: i === 0 ? 13 : i === 3 ? 46 : 20}));
};

const addSourceSheet = (wb: XLSX.WorkBook, sourceName: string, result: MonthResult) => {
  const ws = newSheet('المصدر', 2);
  put(ws, 0, 0, {v: 'البند', s: headerStyle});
  put(ws, 0, 1, {v: 'القيمة', s: headerStyle});
  const rows: [string, string | number][] = [
    ['الشهر', monthLabel(result.month, result.year)],
    ['اسم ملف HR', sourceName],
    ['عدد الموظفين', result.employees.length],
    ['مجموع سند الرواتب', result.totals.payrollDebit],
    ['مجموع باقي المستحقات', result.totals.remaining],
    ['مجموع خصم القروض', result.totals.loanDebit],
    ['مجموع الحسومات', result.totals.deductions],
    ['مجموع الصافي', result.totals.net],
    ['التحذيرات', result.warnings.length ? result.warnings.join(' | ') : 'لا يوجد'],
  ];
  rows.forEach(([k, v], i) => {
    put(ws, i + 1, 0, {v: k, s: textStyle(true)});
    put(ws, i + 1, 1, typeof v === 'number' ? {v, s: moneyStyle()} : {v: String(v), s: textStyle()});
  });
  ws['!cols'] = [{wch: 22}, {wch: 80}];
  finish(ws, rows.length + 1, 2);
  XLSX.utils.book_append_sheet(wb, ws, 'المصدر');
};

const accountingSheet = (title: string, rows: {code: string; debit: number; credit: number; statement: string; name: string}[], result: MonthResult, source: string) => {
  const wb = XLSX.utils.book_new();
  const ws = newSheet(title, 5);
  ['رمز الحساب', 'مدين', 'دائن', 'البيان', 'اسم الحساب'].forEach((h, i) => put(ws, 0, i, {v: h, s: headerStyle}));
  rows.forEach((line, i) => {
    const r = i + 1;
    put(ws, r, 0, {v: line.code, s: textStyle()});
    put(ws, r, 1, {v: line.debit, s: moneyStyle()});
    put(ws, r, 2, {v: line.credit, s: moneyStyle()});
    put(ws, r, 3, {v: line.statement, s: textStyle()});
    put(ws, r, 4, {v: line.name, s: textStyle()});
    ws['!rows']![r] = {hpt: 20};
  });
  const totalRow = rows.length + 1;
  put(ws, totalRow, 0, {v: 'المجموع', s: textStyle(true)});
  put(ws, totalRow, 1, {v: rows.reduce((s, l) => s + l.debit, 0), s: moneyStyle(true)});
  put(ws, totalRow, 2, {v: rows.reduce((s, l) => s + l.credit, 0), s: moneyStyle(true)});
  put(ws, totalRow, 3, {v: '', s: textStyle()});
  put(ws, totalRow, 4, {v: '', s: textStyle()});
  finish(ws, totalRow + 1, 5);
  ws['!views'] = [{RTL: true}];
  XLSX.utils.book_append_sheet(wb, ws, title);
  addSourceSheet(wb, source, result);
  return wb;
};

export const buildPayrollVoucher = (result: MonthResult, source: string) =>
  accountingSheet('سند الرواتب', result.payrollVoucher, result, source);

export const buildRemainingDues = (result: MonthResult, source: string) =>
  accountingSheet('سند باقي المستحقات', result.remainingDues, result, source);

export const buildLoanVoucher = (result: MonthResult, source: string) =>
  accountingSheet('سند خصم القروض', result.loanVoucher, result, source);

export const buildDeductionsReport = (result: MonthResult, source: string) => {
  const wb = XLSX.utils.book_new();
  const ws = newSheet('تقرير الحسومات', 4);
  addTitle(ws, `تقرير الحسومات والاستقطاعات عن شهر ${monthLabel(result.month, result.year)}`, 4);
  ['اسم الموظف', 'بيان الحسم', 'قيمة الحسم', 'إجمالي حسومات الموظف'].forEach((h, i) =>
    put(ws, 1, i, {v: h, s: headerStyle}));
  const totals = new Map<string, number>();
  result.deductions.forEach(d => totals.set(d.employee, (totals.get(d.employee) ?? 0) + d.amount));
  result.deductions.forEach((d, i) => {
    const r = i + 2;
    put(ws, r, 0, {v: d.employee, s: textStyle()});
    put(ws, r, 1, {v: d.label, s: textStyle()});
    put(ws, r, 2, {v: d.amount, s: moneyStyle()});
    put(ws, r, 3, {v: totals.get(d.employee) ?? 0, s: moneyStyle(true)});
  });
  const sum = result.deductions.reduce((s, d) => s + d.amount, 0);
  const tr = result.deductions.length + 2;
  put(ws, tr, 0, {v: 'المجموع', s: textStyle(true)});
  put(ws, tr, 1, {v: '', s: textStyle()});
  put(ws, tr, 2, {v: sum, s: moneyStyle(true)});
  put(ws, tr, 3, {v: sum, s: moneyStyle(true)});
  finish(ws, tr + 1, 4);
  ws['!views'] = [{RTL: true}];
  XLSX.utils.book_append_sheet(wb, ws, 'تقرير الحسومات');
  addSourceSheet(wb, source, result);
  return wb;
};

export const buildEntitlementsReport = (result: MonthResult, source: string) => {
  const wb = XLSX.utils.book_new();
  const ws = newSheet('تقرير المستحقين', 5);
  addTitle(ws, `تقرير رواتب الموظفين عن شهر ${monthLabel(result.month, result.year)} مع عمولة المندوبين`, 5);
  ['الموظف', '', 'الإجمالي', 'تفصيلي', 'البيان'].forEach((h, i) => put(ws, 1, i, {v: h, s: headerStyle}));
  let r = 2;
  let reportTotal = 0;
  const byName = new Map(result.employees.map(row => [row.emp.name, row]));
  result.payslips.forEach(p => {
    const row = byName.get(p.employee);
    const items: {label: string; amount: number}[] = [];
    const extras = p.entitlements.slice(1);
    const total = row ? row.reportEntitlements : p.totalEntitlements;
    const hrDue = total - extras.reduce((s, x) => s + x.amount, 0);
    reportTotal += total;
    items.push({label: 'الراتب المستحق حسب HR', amount: hrDue});
    extras.forEach(x => items.push(x));
    put(ws, r, 0, {v: p.employee, s: textStyle(true)});
    put(ws, r, 2, {v: total, s: moneyStyle(true)});
    ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r, c: 0}, e: {r: r + items.length - 1, c: 1}}];
    items.forEach(item => {
      put(ws, r, 3, {v: item.amount, s: moneyStyle()});
      put(ws, r, 4, {v: item.label, s: textStyle()});
      r++;
    });
  });
  const tr = r;
  put(ws, tr, 0, {v: 'المجموع', s: textStyle(true)});
  put(ws, tr, 2, {v: reportTotal, s: moneyStyle(true)});
  put(ws, tr, 3, {v: '', s: textStyle()});
  put(ws, tr, 4, {v: '', s: textStyle()});
  finish(ws, tr + 1, 5);
  ws['!views'] = [{RTL: true}];
  XLSX.utils.book_append_sheet(wb, ws, 'تقرير المستحقين');
  addSourceSheet(wb, source, result);
  return wb;
};

export const buildPayslips = (result: MonthResult, source: string) => {
  const wb = XLSX.utils.book_new();
  const perSheet = 4;
  for (let i = 0; i < result.payslips.length; i += perSheet) {
    const chunk = result.payslips.slice(i, i + perSheet);
    const title = `شيكات ${i + 1}-${i + chunk.length}`;
    const ws = newSheet(title, 6);
    let r = 0;
    chunk.forEach((p, idx) => {
      put(ws, r, 0, {v: `شيك قبض / كشف راتب موظف (${i + idx + 1})`, s: titleStyle});
      ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r, c: 0}, e: {r, c: 5}}];
      r++;
      put(ws, r, 0, {v: `كشف تفصيلي شهر ${monthLabel(result.month, result.year)}`, s: textStyle(true)});
      r++;
      put(ws, r, 0, {v: 'اسم الموظف:', s: textStyle()});
      put(ws, r, 1, {v: p.employee, s: textStyle(true)});
      put(ws, r, 3, {v: 'رمز الموظف:', s: textStyle()});
      put(ws, r, 4, {v: p.accountCode, s: textStyle()});
      r++;
      put(ws, r, 0, {v: 'الاستحقاقات (الإضافات)', s: headerStyle});
      put(ws, r, 3, {v: 'الاستقطاعات (الخصومات)', s: headerStyle});
      r++;
      const n = Math.max(p.entitlements.length, p.deductions.length);
      for (let k = 0; k < n; k++) {
        const e = p.entitlements[k];
        const d = p.deductions[k];
        put(ws, r, 0, {v: e?.label ?? '', s: textStyle()});
        put(ws, r, 2, {v: e?.amount ?? 0, s: moneyStyle()});
        put(ws, r, 3, {v: d?.label ?? '', s: textStyle()});
        put(ws, r, 5, {v: d?.amount ?? 0, s: moneyStyle()});
        r++;
      }
      put(ws, r, 0, {v: 'إجمالي الاستحقاقات (المستحق)', s: textStyle(true)});
      put(ws, r, 2, {v: p.totalEntitlements, s: moneyStyle(true)});
      put(ws, r, 3, {v: 'إجمالي الاستقطاعات', s: textStyle(true)});
      put(ws, r, 5, {v: p.totalDeductions, s: moneyStyle(true)});
      r++;
      put(ws, r, 0, {v: 'صافي الراتب', s: textStyle(true)});
      put(ws, r, 5, {v: p.net, s: moneyStyle(true)});
      r += 2;
    });
    finish(ws, r, 6);
    ws['!cols'] = [{wch: 28}, {wch: 6}, {wch: 14}, {wch: 28}, {wch: 6}, {wch: 14}];
    ws['!views'] = [{RTL: true}];
    XLSX.utils.book_append_sheet(wb, ws, title);
  }
  addSourceSheet(wb, source, result);
  return wb;
};

export const writeWorkbookBase64 = (wb: XLSX.WorkBook): string =>
  XLSX.write(wb, {type: 'base64', bookType: 'xlsx'}) as string;
