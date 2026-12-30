import {norm, nameKey} from './normalize';
import {toNumber} from './format';
import type {ColumnRule, Employee, ExtraLine, HrReport} from './types';

type Field =
  | 'id' | 'name' | 'hrSalaryDue' | 'base' | 'compensation' | 'totalSalary' | 'advance'
  | 'absence' | 'late' | 'transport' | 'bonusNoLate' | 'bonusNoAbsence' | 'loan'
  | 'commission' | 'phone' | 'incentive' | 'hrNet' | 'dedBonusNoLate' | 'dedBonusNoAbsence';

const RAW_HEADERS: Record<string, Field> = {
  'رمز الموظف': 'id',
  'كود الموظف': 'id',
  'رقم الموظف': 'id',
  'اسم الموظف': 'name',
  'الراتب المستحق': 'hrSalaryDue',
  'الراتب المقطوع': 'base',
  'التعويضات': 'compensation',
  'إجمالي الراتب': 'totalSalary',
  'السلفة الشهرية': 'advance',
  'سلفة شهرية': 'advance',
  'أيام غياب غير مبرر': 'absence',
  'غياب غير مبرر': 'absence',
  'تأخير غير مبرر': 'late',
  'تاخير غير مبرر': 'late',
  'بدل مواصلات': 'transport',
  'مكافأة عدم تأخر': 'bonusNoLate',
  'مكافأة عدم تاخر': 'bonusNoLate',
  'مكافأة عدم غياب': 'bonusNoAbsence',
  'قرض على الراتب': 'loan',
  'عمولات بيع': 'commission',
  'بدل مكالمات جوال': 'phone',
  'حوافز': 'incentive',
  'الراتب الصافي': 'hrNet',
  'حسم مكافأة عدم تأخر': 'dedBonusNoLate',
  'حسم مكافأة عدم غياب': 'dedBonusNoAbsence',
};

const HEADERS: Record<string, Field> = Object.fromEntries(
  Object.entries(RAW_HEADERS).map(([k, v]) => [norm(k), v]),
);

const NUMERIC_FIELDS: Field[] = [
  'hrSalaryDue', 'base', 'compensation', 'totalSalary', 'advance', 'absence', 'late',
  'transport', 'bonusNoLate', 'bonusNoAbsence', 'loan', 'commission', 'phone', 'incentive',
  'hrNet', 'dedBonusNoLate', 'dedBonusNoAbsence',
];

/** Locates the header row (first row containing both an id-like and a name-like header). */
const findHeaderRow = (rows: unknown[][]): number => {
  for (let r = 0; r < Math.min(rows.length, 15); r++) {
    const cells = (rows[r] || []).map(c => norm(c));
    if (cells.some(c => HEADERS[c] === 'id') && cells.some(c => HEADERS[c] === 'name')) return r;
  }
  return 0;
};

const isSummaryRow = (id: string, name: string): boolean =>
  /مجموع|المجموع|الاجمالي|إجمالي/.test(name) || (/^\d+$/.test(id) === false && !/^\d+$/.test(id.replace(/\s/g, '')));

export const parseHrRows = (
  rows: unknown[][],
  fileName: string,
  sheetName: string,
  rules: Record<string, ColumnRule> = {},
): HrReport => {
  const headerRow = findHeaderRow(rows);
  const headers = (rows[headerRow] || []).map(h => String(h ?? '').trim());
  const colField: Record<number, Field> = {};
  const unknownColumns: string[] = [];
  headers.forEach((h, i) => {
    if (!h) return;
    const f = HEADERS[norm(h)];
    if (f) colField[i] = f;
    else unknownColumns.push(h);
  });
  const employees: Employee[] = [];
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const rec: Partial<Record<Field, unknown>> = {};
    Object.entries(colField).forEach(([i, f]) => (rec[f] = row[Number(i)]));
    const name = String(rec.name ?? '').trim();
    const idRaw = rec.id;
    const id = idRaw === undefined || idRaw === null ? '' : String(idRaw).trim();
    if (!name && !id) continue;
    if (isSummaryRow(id, name)) continue;
    const emp: Employee = {
      id, name,
      base: 0, compensation: 0, totalSalary: 0, hrSalaryDue: 0, advance: 0, absence: 0, late: 0,
      transport: 0, bonusNoLate: 0, bonusNoAbsence: 0, loan: 0, hrNet: 0, dedBonusNoLate: 0,
      dedBonusNoAbsence: 0, commission: 0, phone: 0, incentive: 0,
      extraEntitlements: [], extraDeductions: [],
    };
    NUMERIC_FIELDS.forEach(f => ((emp as unknown as Record<string, number>)[f] = toNumber(rec[f])));
    emp.hrNetPresent = rec.hrNet !== undefined && rec.hrNet !== null && String(rec.hrNet).trim() !== '';
    headers.forEach((h, i) => {
      if (!h || HEADERS[norm(h)]) return;
      const rule = rules[h];
      const amount = toNumber(row[i]);
      if (!rule || rule.kind === 'info' || !amount) return;
      const line: ExtraLine = {
        label: h,
        amount,
        debitCode: rule.customCode ?? '',
        debitName: rule.customName ?? '',
      };
      if (rule.kind === 'entitlement') emp.extraEntitlements.push(line);
      else emp.extraDeductions.push(line);
    });
    employees.push(emp);
  }
  return {employees, unknownColumns: [...new Set(unknownColumns)], fileName, sheetName};
};

export const employeeIndex = (report: HrReport | null): Map<string, Employee> => {
  const m = new Map<string, Employee>();
  report?.employees.forEach(e => m.set(nameKey(e.name), e));
  return m;
};
