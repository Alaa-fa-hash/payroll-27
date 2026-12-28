import {nameKey, norm} from './normalize';
import type {AccountDirectory, PostingAccount} from './types';

const POSTING_BY_CODE: Record<string, PostingAccount['key']> = {
  '411000': 'salary',
  '411001': 'allowance',
  '411002': 'commission',
  '411003': 'bonus',
  '41101': 'deduction',
  '21128': 'payable',
};

const POSTING_BY_NAME: [RegExp, PostingAccount['key']][] = [
  [/مستحق(ه|ة) الدفع/, 'payable'],
  [/حسم من الرواتب/, 'deduction'],
  [/الرواتب والاجور المقطوعه/, 'salary'],
  [/التعويضات والبدلات/, 'allowance'],
  [/العمولات والحوافز/, 'commission'],
  [/الاضافي والاجازات/, 'bonus'],
];

const LOAN_PREFIX = /^(قرض|قروض|سلفة\s?قرض)\s+/;

export const parseAccountRows = (
  rows: unknown[][],
  fileName: string,
  sheetName: string,
  importedAt = new Date().toISOString(),
): AccountDirectory => {
  // Find header row with both "اسم الحساب" and "رمز الحساب"
  let headerRow = -1;
  let nameCol = -1;
  let codeCol = -1;
  for (let r = 0; r < Math.min(rows.length, 10) && headerRow < 0; r++) {
    const cells = (rows[r] || []).map(c => norm(c));
    const n = cells.findIndex(c => c === 'اسم الحساب');
    const cIdx = cells.findIndex(c => c === 'رمز الحساب');
    if (n >= 0 && cIdx >= 0) {
      headerRow = r;
      nameCol = n;
      codeCol = cIdx;
    }
  }
  if (headerRow < 0) throw new Error('لم يتم العثور على أعمدة "اسم الحساب" و"رمز الحساب" في الملف');

  const posting: AccountDirectory['posting'] = {
    salary: {code: '411000', name: 'الرواتب والأجور المقطوعة'},
    allowance: {code: '411001', name: 'التعويضات والبدلات'},
    commission: {code: '411002', name: 'العمولات والحوافز'},
    bonus: {code: '411003', name: 'الإضافي والإجازات والمكافآت والهدايا'},
    deduction: {code: '41101', name: 'حسم من الرواتب'},
    payable: {code: '21128', name: 'رواتب وأجور وتعويضات وبدلات وحوافز مستحقة الدفع'},
  };
  const employees: AccountDirectory['employees'] = {};
  const loans: AccountDirectory['loans'] = {};
  const all: AccountDirectory['all'] = [];
  const seen = new Set<string>();
  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] || [];
    const name = String(row[nameCol] ?? '').trim();
    const rawCode = row[codeCol];
    if (!name || rawCode === undefined || rawCode === null || String(rawCode).trim() === '') continue;
    const code = typeof rawCode === 'number' ? String(Math.trunc(rawCode)) : String(rawCode).trim().replace(/\.0$/, '');
    const key = `${code}|${nameKey(name)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    all.push({code, name});
    const n = norm(name);
    const postingKey = POSTING_BY_CODE[code] ?? POSTING_BY_NAME.find(([re]) => re.test(n))?.[1];
    if (postingKey) {
      posting[postingKey] = {code, name};
      continue;
    }
    const loan = LOAN_PREFIX.exec(n);
    if (loan) {
      const person = name.split(/\s+/).slice(1).join(' ');
      loans[nameKey(person)] = {code, name};
      continue;
    }
    employees[nameKey(name)] = {code, name};
  }
  return {posting, employees, loans, all, fileName, sheetName, importedAt, rowCount: all.length};
};

/** Picks the account sheet that holds posting accounts; prefers the unified directory sheet. */
export const pickAccountSheetRows = (sheets: {name: string; rows: unknown[][]}[]): {name: string; rows: unknown[][]} => {
  const withPosting = sheets.find(s => s.rows.some(r => (r || []).some(c => norm(c) === 'رواتب وأجور وتعويضات وبدلات وحوافز مستحقه الدفع')));
  const unified = sheets.find(s => /موحد/.test(s.name));
  return withPosting ?? unified ?? sheets[0];
};
