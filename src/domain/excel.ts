import * as XLSX from 'xlsx-js-style';
import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import {buildNetComparisons} from './engine';
import {monthLabel, payslipDisplayLabel} from './format';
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

const accountingSheet = (title: string, rows: {code: string; debit: number; credit: number; statement: string; name: string}[], result: MonthResult, source: string, includeSource = true) => {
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
  if (includeSource) addSourceSheet(wb, source, result);
  return wb;
};

const addNetComparisonSheet = (wb: XLSX.WorkBook, result: MonthResult) => {
  const comparisons = buildNetComparisons(result);
  const ws = newSheet('فروقات HR والتطبيق', 5);
  addTitle(ws, `مقارنة صافي HR والتطبيق عن ${monthLabel(result.month, result.year)}`, 5);
  const subtitle = comparisons.length
    ? 'الفرق = صافي التطبيق − صافي HR. الخلايا الفارغة في HR لا تدخل المقارنة.'
    : 'لا توجد قيم في عمود «الراتب الصافي» في HR لإجراء المقارنة.';
  for (let c = 0; c < 5; c++) put(ws, 1, c, {v: c === 0 ? subtitle : '', s: textStyle()});
  ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: 1, c: 0}, e: {r: 1, c: 4}}];
  ws['!rows']![1] = {hpt: 26};
  ['اسم الموظف', 'صافي HR', 'صافي التطبيق', 'الفرق (التطبيق − HR)', 'الفرق المطلق'].forEach((h, i) =>
    put(ws, 2, i, {v: h, s: headerStyle}));
  comparisons.forEach((comparison, i) => {
    const r = i + 3;
    put(ws, r, 0, {v: comparison.employee, s: textStyle()});
    put(ws, r, 1, {v: comparison.hrNet, s: moneyStyle()});
    put(ws, r, 2, {v: comparison.appNet, s: moneyStyle()});
    putFormula(ws, r, 3, comparison.difference, `C${r + 1}-B${r + 1}`, moneyStyle());
    putFormula(ws, r, 4, comparison.absoluteDifference, `ABS(D${r + 1})`, moneyStyle());
    ws['!rows']![r] = {hpt: 21};
  });
  const netTotalRow = comparisons.length + 3;
  const absoluteTotalRow = netTotalRow + 1;
  const totalSigned = comparisons.reduce((sum, c) => sum + c.difference, 0);
  const totalAbsolute = comparisons.reduce((sum, c) => sum + c.absoluteDifference, 0);
  const totalLabelStyle = textStyle(true);
  for (let c = 0; c < 3; c++) {
    put(ws, netTotalRow, c, {v: c === 0 ? 'صافي الفروقات (التطبيق − HR)' : '', s: totalLabelStyle});
    put(ws, absoluteTotalRow, c, {v: c === 0 ? 'إجمالي الفروقات المطلقة' : '', s: totalLabelStyle});
  }
  ws['!merges'] = [...(ws['!merges'] ?? []),
    {s: {r: netTotalRow, c: 0}, e: {r: netTotalRow, c: 2}},
    {s: {r: absoluteTotalRow, c: 0}, e: {r: absoluteTotalRow, c: 2}},
  ];
  if (comparisons.length) {
    putFormula(ws, netTotalRow, 3, totalSigned, `SUM(D4:D${comparisons.length + 3})`, moneyStyle(true));
    putFormula(ws, absoluteTotalRow, 4, totalAbsolute, `SUM(E4:E${comparisons.length + 3})`, moneyStyle(true));
  } else {
    put(ws, netTotalRow, 3, {v: 0, s: moneyStyle(true)});
    put(ws, absoluteTotalRow, 4, {v: 0, s: moneyStyle(true)});
  }
  put(ws, netTotalRow, 4, {v: '', s: moneyStyle(true)});
  put(ws, absoluteTotalRow, 3, {v: '', s: moneyStyle(true)});
  ws['!rows']![netTotalRow] = {hpt: 23};
  ws['!rows']![absoluteTotalRow] = {hpt: 23};
  finish(ws, absoluteTotalRow + 1, 5);
  ws['!cols'] = [{wch: 28}, {wch: 18}, {wch: 20}, {wch: 24}, {wch: 20}];
  ws['!views'] = [{RTL: true, showGridLines: false}];
  XLSX.utils.book_append_sheet(wb, ws, 'فروقات HR والتطبيق');
};

export const buildPayrollVoucher = (result: MonthResult, source: string) =>
  accountingSheet('سند الرواتب', result.payrollVoucher, result, source);

export const buildRemainingDues = (result: MonthResult, source: string) => {
  const wb = accountingSheet('سند باقي المستحقات', result.remainingDues, result, source, false);
  addNetComparisonSheet(wb, result);
  return wb;
};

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
  const ws = newSheet('صافي راتب الموظفين', 4);
  const palette = {
    oliveDark: '1B4332', oliveMid: '264638', beigeLight: 'F4F1EA', subtitleText: 'D8E2DC',
    sectionFill: 'E6EFEA', blockFillPrimaryGroup: 'EFECE3', blockFillSecondaryGroup: 'F4F1EA',
    subtotalFill: 'F0EDE4', detailRowEven: 'FFFFFF', detailRowOdd: 'FAF9F6',
    borderCream: 'D5CBB8', accentGold: 'B59148', textDark: '1B2E24',
  };
  const edge = {style: 'thin', color: {rgb: palette.borderCream}};
  const reportStyle = (
    fill: string,
    {bold = false, horizontal = 'right', color = palette.textDark, size = 10, number = false}: {
      bold?: boolean; horizontal?: 'right' | 'center'; color?: string; size?: number; number?: boolean;
    } = {},
  ): object => ({
    font: {name: 'Calibri', sz: size, bold, color: {rgb: color}},
    fill: {patternType: 'solid', fgColor: {rgb: fill}},
    alignment: {horizontal, vertical: 'center', wrapText: true, readingOrder: 2},
    border: {top: edge, bottom: edge, left: edge, right: edge},
    ...(number ? {numFmt: '#,##0'} : {}),
  });
  const mergeRow = (row: number, text: string, style: object) => {
    for (let c = 0; c < 4; c++) put(ws, row, c, {v: c === 0 ? text : '', s: style});
    ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: row, c: 0}, e: {r: row, c: 3}}];
  };
  const mergeColumn = (start: number, end: number, col: number, value: string | number, style: object, formula?: string) => {
    for (let row = start; row <= end; row++) put(ws, row, col, {v: row === start ? value : '', s: style});
    if (formula && typeof value === 'number') putFormula(ws, start, col, value, formula, style);
    ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: start, c: col}, e: {r: end, c: col}}];
  };

  mergeRow(0, 'صافي راتب الموظفين', reportStyle(palette.oliveDark, {bold: true, horizontal: 'center', color: palette.beigeLight, size: 15}));
  mergeRow(1, `كشف تفصيلي لشهر ${monthLabel(result.month, result.year)}`, reportStyle(palette.oliveMid, {bold: true, horizontal: 'center', color: palette.subtitleText, size: 11}));
  mergeRow(2, 'بيانات الموظفين وتفاصيل الرواتب المستحقة حسب تقرير HR', reportStyle(palette.sectionFill, {bold: true, horizontal: 'center', color: palette.oliveDark, size: 11}));
  ['اسم الموظف', 'تفاصيل الاستحقاقات', 'بيان التفصيل', 'مجموع الاستحقاقات'].forEach((heading, col) =>
    put(ws, 3, col, {v: heading, s: reportStyle(palette.blockFillPrimaryGroup, {bold: true, horizontal: col === 0 || col === 3 ? 'center' : 'right', color: palette.oliveDark})}));
  ws['!rows']![0] = {hpt: 30};
  ws['!rows']![1] = {hpt: 23};
  ws['!rows']![2] = {hpt: 25};
  ws['!rows']![3] = {hpt: 23};

  let r = 4;
  const subtotalRows: number[] = [];
  let reportTotal = 0;
  const byName = new Map(result.employees.map(row => [row.emp.name, row]));
  result.payslips.forEach((p, employeeIndex) => {
    const employee = byName.get(p.employee);
    const extras = p.entitlements.slice(1);
    const total = employee ? employee.reportEntitlements : p.totalEntitlements;
    const hrDue = total - extras.reduce((sum, item) => sum + item.amount, 0);
    const items = [{label: 'الراتب المستحق حسب HR', amount: hrDue}, ...extras];
    const firstDetailRow = r;
    const subtotalRow = firstDetailRow + items.length;
    const blockFill = employeeIndex % 2 === 0 ? palette.blockFillPrimaryGroup : palette.blockFillSecondaryGroup;
    reportTotal += total;

    items.forEach((item, itemIndex) => {
      const row = firstDetailRow + itemIndex;
      const detailFill = itemIndex % 2 === 0 ? palette.detailRowEven : palette.detailRowOdd;
      put(ws, row, 1, {v: item.amount, s: reportStyle(detailFill, {number: true})});
      put(ws, row, 2, {v: item.label, s: reportStyle(detailFill)});
      ws['!rows']![row] = {hpt: 21};
    });

    const subtotalExcelRow = subtotalRow + 1;
    put(ws, subtotalRow, 1, {v: '', s: reportStyle(palette.subtotalFill, {bold: true, number: true})});
    putFormula(ws, subtotalRow, 1, total, `SUM(B${firstDetailRow + 1}:B${subtotalRow})`, reportStyle(palette.subtotalFill, {bold: true, number: true}));
    put(ws, subtotalRow, 2, {v: `مجموع مستحقات ${p.employee}`, s: reportStyle(palette.subtotalFill, {bold: true})});
    const employeeBlockStyle = reportStyle(blockFill, {bold: true, horizontal: 'center', color: palette.oliveDark});
    const referenceStyle = reportStyle(blockFill, {bold: true, horizontal: 'center', color: palette.oliveDark, number: true});
    mergeColumn(firstDetailRow, subtotalRow, 0, p.employee, employeeBlockStyle);
    mergeColumn(firstDetailRow, subtotalRow, 3, total, referenceStyle, `B${subtotalExcelRow}`);
    ws['!rows']![subtotalRow] = {hpt: 23};
    subtotalRows.push(subtotalRow);
    r = subtotalRow + 1;
  });

  const grandTotalRow = r;
  const grandFill = palette.oliveMid;
  const grandStyle = reportStyle(grandFill, {bold: true, color: palette.beigeLight});
  const grandNumberStyle = reportStyle(grandFill, {bold: true, horizontal: 'center', color: palette.beigeLight, number: true});
  put(ws, grandTotalRow, 0, {v: 'المجموع الكلي', s: grandStyle});
  put(ws, grandTotalRow, 1, {v: '', s: grandNumberStyle});
  put(ws, grandTotalRow, 2, {v: '', s: grandStyle});
  put(ws, grandTotalRow, 3, {v: '', s: grandNumberStyle});
  const sumB = subtotalRows.length ? `SUM(${subtotalRows.map(row => `B${row + 1}`).join(',')})` : '0';
  const sumD = subtotalRows.length ? `SUM(${subtotalRows.map(row => `D${row + 1}`).join(',')})` : '0';
  putFormula(ws, grandTotalRow, 1, reportTotal, sumB, grandNumberStyle);
  putFormula(ws, grandTotalRow, 3, reportTotal, sumD, grandNumberStyle);
  ws['!rows']![grandTotalRow] = {hpt: 27};

  ws['!ref'] = XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: grandTotalRow, c: 3}});
  ws['!cols'] = [{wch: 24}, {wch: 30}, {wch: 34}, {wch: 24}];
  ws['!views'] = [{RTL: true, showGridLines: false}];
  (ws as any)['!pageSetup'] = {paperSize: '9', orientation: 'portrait', fitToWidth: 1, fitToHeight: 0};
  XLSX.utils.book_append_sheet(wb, ws, 'صافي راتب الموظفين');
  addSourceSheet(wb, source, result);
  return wb;
};

export const buildPayslips = (result: MonthResult, source: string) => {
  const wb = XLSX.utils.book_new();
  const perSheet = 4;
  const colors = {
    cream: 'FBF7EE', creamHeader: 'E7E1D5', blueHead: '78A8D0', pinkHead: 'DD8997',
    ent: 'E2EDF7', ded: 'F8E5E9', total: 'E8E8E6', net: 'E8F5E9',
    text: '17365D', headerText: 'F8F0DD',
  };
  const cardStyle = (fill: string, bold = false, horizontal: 'right' | 'center' = 'right', fontColor = colors.text): object => ({
    font: {name: FONT, sz: 10, bold, color: {rgb: fontColor}},
    fill: {patternType: 'solid', fgColor: {rgb: fill}},
    alignment: {horizontal, vertical: 'center', wrapText: true, readingOrder: 2},
  });
  const moneyCardStyle = (fill: string, bold = false, fontColor = colors.text): object => ({
    ...cardStyle(fill, bold, 'center', fontColor),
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
      const n = Math.max(1, p.entitlements.length, p.deductions.length);
      const cardStart = r;
      const detailStart = cardStart + 4;
      const totalRow = detailStart + n;
      const netRow = totalRow + 1;
      const allCells = (row: number, fill: string, bold = false, align: 'right' | 'center' = 'right', fontColor = colors.text) => {
        for (let c = 0; c < 6; c++) put(ws, row, c, {v: '', s: cardStyle(fill, bold, align, fontColor)});
      };

      allCells(cardStart, colors.creamHeader, true, 'center');
      put(ws, cardStart, 0, {v: 'شيك قبض / كشف راتب موظف', s: cardStyle(colors.creamHeader, true, 'center')});
      ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: cardStart, c: 0}, e: {r: cardStart, c: 5}}];
      ws['!rows']![cardStart] = {hpt: 26};

      allCells(cardStart + 1, colors.cream, false, 'center');
      put(ws, cardStart + 1, 0, {v: `كشف تفصيلي شهر ${monthLabel(result.month, result.year)}`, s: cardStyle(colors.cream, true, 'center')});
      ws['!merges'] = [...(ws['!merges'] ?? []), {s: {r: cardStart + 1, c: 0}, e: {r: cardStart + 1, c: 5}}];
      ws['!rows']![cardStart + 1] = {hpt: 21};

      allCells(cardStart + 2, colors.cream);
      setMerge(ws, cardStart + 2, 0, 1, 'اسم الموظف:', cardStyle(colors.cream, true));
      setMerge(ws, cardStart + 2, 2, 5, p.employee, cardStyle(colors.cream, true));
      ws['!rows']![cardStart + 2] = {hpt: 23};

      allCells(cardStart + 3, colors.cream);
      setMerge(ws, cardStart + 3, 0, 2, 'الاستحقاقات', cardStyle(colors.blueHead, true, 'center', colors.headerText));
      setMerge(ws, cardStart + 3, 3, 5, 'الاستقطاعات', cardStyle(colors.pinkHead, true, 'center', colors.headerText));
      ws['!rows']![cardStart + 3] = {hpt: 25};

      for (let k = 0; k < n; k++) {
        const row = detailStart + k;
        const e = p.entitlements[k];
        const d = p.deductions[k];
        allCells(row, colors.cream);
        if (e) {
          setMerge(ws, row, 0, 1, payslipDisplayLabel(e.label), cardStyle(colors.ent));
          put(ws, row, 2, {v: e.amount, s: moneyCardStyle(colors.ent)});
        }
        if (d) {
          setMerge(ws, row, 3, 4, payslipDisplayLabel(d.label), cardStyle(colors.ded));
          put(ws, row, 5, {v: d.amount, s: moneyCardStyle(colors.ded)});
        }
        ws['!rows']![row] = {hpt: 20};
      }

      allCells(totalRow, colors.total, true);
      setMerge(ws, totalRow, 0, 1, 'إجمالي الاستحقاقات (المستحق)', cardStyle(colors.total, true));
      const firstDetailExcelRow = detailStart + 1;
      const lastDetailExcelRow = totalRow;
      putFormula(ws, totalRow, 2, p.totalEntitlements, `SUM(C${firstDetailExcelRow}:C${lastDetailExcelRow})`, moneyCardStyle(colors.total, true));
      setMerge(ws, totalRow, 3, 4, 'إجمالي الاستقطاعات', cardStyle(colors.total, true));
      putFormula(ws, totalRow, 5, p.totalDeductions, `SUM(F${firstDetailExcelRow}:F${lastDetailExcelRow})`, moneyCardStyle(colors.total, true));
      ws['!rows']![totalRow] = {hpt: 25};

      allCells(netRow, colors.net, true);
      setMerge(ws, netRow, 0, 2, '', cardStyle(colors.net, true));
      setMerge(ws, netRow, 3, 4, 'صافي الراتب', cardStyle(colors.net, true));
      putFormula(ws, netRow, 5, p.net, `MAX(0,C${totalRow + 1}-F${totalRow + 1})`, moneyCardStyle(colors.net, true));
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
