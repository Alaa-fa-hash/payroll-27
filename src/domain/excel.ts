import * as XLSX from 'xlsx-js-style';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {monthLabel} from './format';
import type {MonthResult} from './types';

type Cell = {v: string | number; s?: object};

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

const putFormula = (ws: XLSX.WorkSheet, r: number, c: number, value: number, formula: string, s: object) => {
  ws[XLSX.utils.encode_cell({r, c})] = {v: value, f: formula, t: 'n', s};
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
  const colors = {
    beige: 'E7E6E1', blue: '2E75B6', red: 'D14B62',
    ent: 'E6F2FA', ded: 'FCE8EC', entTotal: 'D6EAF8',
    dedTotal: 'F7D6DC', net: 'E8F5E9', grid: 'D2D6DA',
    frame: '59636B', divider: '84909A', text: '1E2D3D', white: 'FFFFFF',
  };
  const thinEdge = {style: 'thin', color: {rgb: colors.grid}};
  const frameEdge = {style: 'medium', color: {rgb: colors.frame}};
  const dividerEdge = {style: 'medium', color: {rgb: colors.divider}};
  const cardStyle = (r: number, c: number, start: number, end: number, fill: string, bold = false, horizontal: 'right' | 'center' = 'right'): object => ({
    font: {name: FONT, sz: 10, bold, color: {rgb: colors.text}},
    fill: {patternType: 'solid', fgColor: {rgb: fill}},
    alignment: {horizontal, vertical: 'center', wrapText: true, readingOrder: 2},
    border: {
      top: r === start ? frameEdge : thinEdge,
      bottom: r === end ? frameEdge : thinEdge,
      left: c === 5 ? frameEdge : c === 3 ? dividerEdge : thinEdge,
      right: c === 0 ? frameEdge : c === 2 ? dividerEdge : thinEdge,
    },
  });
  const moneyCardStyle = (r: number, c: number, start: number, end: number, fill: string, bold = false): object => ({
    ...cardStyle(r, c, start, end, fill, bold, 'center'),
    numFmt: MONEY,
  });
  const setMerge = (ws: XLSX.WorkSheet, r: number, c1: number, c2: number, value: string, style: object) => {
    for (let c = c1; c <= c2; c++) put(ws, r, c, {v: c === c1 ? value : '', s: style});
    ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r, c: c1}, e: {r, c: c2}}];
  };
  for (let i = 0; i < result.payslips.length; i += perSheet) {
    const chunk = result.payslips.slice(i, i + perSheet);
    const title = `شيكات ${i + 1}-${i + chunk.length}`;
    const ws = newSheet(title, 6);
    let r = 0;
    chunk.forEach((p, idx) => {
      const cardStart = r;
      const n = Math.max(1, p.entitlements.length, p.deductions.length);
      const detailStart = cardStart + 4;
      const totalRow = detailStart + n;
      const netRow = totalRow + 1;
      const cardEnd = netRow;
      const allCells = (row: number, fill: string, bold = false, align: 'right' | 'center' = 'right') => {
        for (let c = 0; c < 6; c++) put(ws, row, c, {v: '', s: cardStyle(row, c, cardStart, cardEnd, fill, bold, align)});
      };

      allCells(cardStart, colors.beige, true, 'center');
      put(ws, cardStart, 0, {v: 'شيك قبض / كشف راتب موظف', s: cardStyle(cardStart, 0, cardStart, cardEnd, colors.beige, true, 'center')});
      ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: cardStart, c: 0}, e: {r: cardStart, c: 5}}];
      ws['!rows']![cardStart] = {hpt: 26};

      allCells(cardStart + 1, colors.white, false, 'center');
      put(ws, cardStart + 1, 0, {v: `كشف تفصيلي شهر ${monthLabel(result.month, result.year)}`, s: cardStyle(cardStart + 1, 0, cardStart, cardEnd, colors.white, true, 'center')});
      ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: cardStart + 1, c: 0}, e: {r: cardStart + 1, c: 5}}];
      ws['!rows']![cardStart + 1] = {hpt: 21};

      allCells(cardStart + 2, colors.white);
      setMerge(ws, cardStart + 2, 0, 1, 'اسم الموظف:', cardStyle(cardStart + 2, 0, cardStart, cardEnd, colors.white, true));
      put(ws, cardStart + 2, 2, {v: p.employee, s: cardStyle(cardStart + 2, 2, cardStart, cardEnd, colors.white, true)});
      setMerge(ws, cardStart + 2, 3, 4, 'رمز الموظف:', cardStyle(cardStart + 2, 3, cardStart, cardEnd, colors.white, true));
      put(ws, cardStart + 2, 5, {v: p.accountCode, s: cardStyle(cardStart + 2, 5, cardStart, cardEnd, colors.white, true, 'center')});
      ws['!rows']![cardStart + 2] = {hpt: 23};

      allCells(cardStart + 3, colors.blue, true, 'center');
      setMerge(ws, cardStart + 3, 0, 2, 'الاستحقاقات', cardStyle(cardStart + 3, 0, cardStart, cardEnd, colors.blue, true, 'center'));
      setMerge(ws, cardStart + 3, 3, 5, 'الاستقطاعات', cardStyle(cardStart + 3, 3, cardStart, cardEnd, colors.red, true, 'center'));
      ws['!rows']![cardStart + 3] = {hpt: 25};

      for (let k = 0; k < n; k++) {
        const row = detailStart + k;
        const e = p.entitlements[k];
        const d = p.deductions[k];
        allCells(row, colors.ent);
        for (let c = 3; c < 6; c++) put(ws, row, c, {v: '', s: cardStyle(row, c, cardStart, cardEnd, colors.ded)});
        setMerge(ws, row, 0, 1, e?.label ?? '', cardStyle(row, 0, cardStart, cardEnd, colors.ent));
        put(ws, row, 2, {v: e?.amount ?? '', s: moneyCardStyle(row, 2, cardStart, cardEnd, colors.ent)});
        setMerge(ws, row, 3, 4, d?.label ?? '', cardStyle(row, 3, cardStart, cardEnd, colors.ded));
        put(ws, row, 5, {v: d?.amount ?? '', s: moneyCardStyle(row, 5, cardStart, cardEnd, colors.ded)});
        ws['!rows']![row] = {hpt: 20};
      }

      allCells(totalRow, colors.entTotal, true);
      for (let c = 3; c < 6; c++) put(ws, totalRow, c, {v: '', s: cardStyle(totalRow, c, cardStart, cardEnd, colors.dedTotal, true)});
      setMerge(ws, totalRow, 0, 1, 'إجمالي الاستحقاقات (المستحق)', cardStyle(totalRow, 0, cardStart, cardEnd, colors.entTotal, true));
      const firstDetailExcelRow = detailStart + 1;
      const lastDetailExcelRow = totalRow;
      putFormula(ws, totalRow, 2, p.totalEntitlements, `SUM(C${firstDetailExcelRow}:C${lastDetailExcelRow})`, moneyCardStyle(totalRow, 2, cardStart, cardEnd, colors.entTotal, true));
      setMerge(ws, totalRow, 3, 4, 'إجمالي الاستقطاعات', cardStyle(totalRow, 3, cardStart, cardEnd, colors.dedTotal, true));
      putFormula(ws, totalRow, 5, p.totalDeductions, `SUM(F${firstDetailExcelRow}:F${lastDetailExcelRow})`, moneyCardStyle(totalRow, 5, cardStart, cardEnd, colors.dedTotal, true));
      ws['!rows']![totalRow] = {hpt: 25};

      allCells(netRow, colors.net, true);
      setMerge(ws, netRow, 0, 2, '', cardStyle(netRow, 0, cardStart, cardEnd, colors.net, true));
      setMerge(ws, netRow, 3, 4, 'صافي الراتب', cardStyle(netRow, 3, cardStart, cardEnd, colors.net, true));
      putFormula(ws, netRow, 5, p.net, `MAX(0,C${totalRow + 1}-F${totalRow + 1})`, moneyCardStyle(netRow, 5, cardStart, cardEnd, colors.net, true));
      ws['!rows']![netRow] = {hpt: 27};
      r = netRow + 2;
      if (idx < chunk.length - 1) ws['!rows']![r - 1] = {hpt: 8};
    });
    finish(ws, r, 6);
    ws['!cols'] = [{wch: 18}, {wch: 18}, {wch: 14}, {wch: 18}, {wch: 18}, {wch: 14}];
    ws['!views'] = [{RTL: true}];
    (ws as any)['!pageSetup'] = {paperSize: '9', orientation: 'portrait', fitToWidth: 1, fitToHeight: 1};
    (ws as any)['!margins'] = {left: 0.25, right: 0.25, top: 0.3, bottom: 0.3, header: 0.15, footer: 0.15};
    XLSX.utils.book_append_sheet(wb, ws, title);
  }
  addSourceSheet(wb, source, result);
  return wb;
};

const encodeBase64 = (bytes: Uint8Array): string => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let output = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const remaining = bytes.length - i;
    const value = (bytes[i] << 16) | ((remaining > 1 ? bytes[i + 1] : 0) << 8) | (remaining > 2 ? bytes[i + 2] : 0);
    output += alphabet[(value >>> 18) & 63] + alphabet[(value >>> 12) & 63]
      + (remaining > 1 ? alphabet[(value >>> 6) & 63] : '=')
      + (remaining > 2 ? alphabet[value & 63] : '=');
  }
  return output;
};

export const writeWorkbookBase64 = (wb: XLSX.WorkBook): string =>
  XLSX.write(wb, {type: 'base64', bookType: 'xlsx'}) as string;

export const writePayslipsWorkbookBase64 = (wb: XLSX.WorkBook): string => {
  const original = XLSX.write(wb, {type: 'array', bookType: 'xlsx'}) as Uint8Array;
  const files = unzipSync(new Uint8Array(original));
  wb.SheetNames.forEach((sheetName, index) => {
    if (!sheetName.startsWith('شيكات ')) return;
    const path = `xl/worksheets/sheet${index + 1}.xml`;
    const source = files[path];
    if (!source) throw new Error(`لم يتم العثور على ورقة ${sheetName} داخل ملف Excel.`);
    let xml = strFromU8(source);
    xml = xml.replace(/<sheetView\b([^>]*)\/>/, (_match, attrs: string) => {
      const next = attrs.includes('rightToLeft=') ? attrs : `${attrs} rightToLeft="1"`;
      const visible = next.includes('showGridLines=') ? next : `${next} showGridLines="0"`;
      return `<sheetView${visible}/>`;
    });
    xml = xml.replace('<dimension', '<sheetPr><pageSetUpPr fitToPage="1" autoPageBreaks="0"/></sheetPr><dimension');
    xml = xml.replace(/<pageMargins\b([^>]*)\/>/, (_match, attrs: string) =>
      `<printOptions horizontalCentered="1"/><pageMargins${attrs}/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/>`);
    files[path] = strToU8(xml);
  });

  const workbookPath = 'xl/workbook.xml';
  const workbookXml = strFromU8(files[workbookPath]);
  files[workbookPath] = strToU8(workbookXml.includes('<calcPr')
    ? workbookXml.replace(/<calcPr\b[^>]*\/>/, '<calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/>')
    : workbookXml.replace('</workbook>', '<calcPr calcId="191029" calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>'));
  return encodeBase64(zipSync(files, {level: 6}));
};
