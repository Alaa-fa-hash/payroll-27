import {computeMonth} from '../src/domain/engine';
import {parseHrRows} from '../src/domain/hr';
import {parseAccountRows} from '../src/domain/accounts';
import {roundCash} from '../src/domain/format';

const header = ['رمز الموظف', 'الراتب المستحق', 'اسم الموظف', 'الراتب المقطوع', 'التعويضات', 'إجمالي الراتب', 'سلفة شهرية', 'أيام غياب غير مبرر', 'تاخير غير مبرر', 'بدل مواصلات', 'مكافأة عدم تأخر', 'مكافأة عدم غياب', 'قرض على الراتب', 'عمولات بيع', 'بدل مكالمات جوال', 'حوافز', 'الراتب الصافي', 'حسم مكافأة عدم تأخر', 'حسم مكافأة عدم غياب'];
const rows = [
  header,
  ['1', 1000000, 'موظف تجريبي أ', 1000000, 0, 1200000, 200000, 0, 0, 0, 100000, 100000, 0, 0, 0, 0, 0, 0, 0],
  ['2', 0, 'موظف تجريبي ب', 1000000, 0, 1000000, 3000000, 100000, 54_500, 0, 100000, 100000, 500000, 0, 0, 0, 0, 100000, 100000],
  ['3', 0, 'موظف تجريبي ج', 1000000, 0, 1000000, 0, 700000, 0, 347000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  ['المجموع النهائي', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''],
];
const accounts = [
  ['', 'اسم الحساب', 'رمز الحساب'],
  ['', 'الرواتب والأجور المقطوعة', 411000],
  ['', 'التعويضات والبدلات', 411001],
  ['', 'الإضافي والإجازات والمكافآت والهدايا', 411003],
  ['', 'حسم من الرواتب', 41101],
  ['', 'رواتب وأجور وتعويضات وبدلات وحوافز مستحقة الدفع', 21128],
  ['', 'موظف تجريبي أ', 999001],
  ['', 'موظف تجريبي ب', 999002],
  ['', 'موظف تجريبي ج', 999003],
  ['', 'قرض موظف تجريبي ب', 999102],
];

describe('payroll engine rules', () => {
  const report = parseHrRows(rows, 'synthetic.xlsx', 'Report');
  const dir = parseAccountRows(accounts, 'acc.xlsx', 'sheet');
  const result = computeMonth({report, accounts: dir, month: 1, year: 2030});
  const by = (n: string) => result.employees.find(r => r.emp.name === n)!;

  it('skips summary rows and rounds to the nearest 1000', () => {
    expect(report.employees).toHaveLength(3);
    expect(roundCash(54_500)).toBe(55_000);
  });

  it('cancels bonus against its matching deduction', () => {
    expect(by('موظف تجريبي أ').bonusNoLateNet).toBe(100_000);
    expect(by('موظف تجريبي ب').bonusNoLateNet).toBe(0);
    expect(by('موظف تجريبي ب').bonusNoAbsenceNet).toBe(0);
  });

  it('nets absence and late from salary base and keeps vouchers balanced', () => {
    expect(by('موظف تجريبي ب').salaryBase).toBe(845_000);
    expect(result.totals.payrollDebit).toBe(result.totals.payrollCredit);
    expect(result.totals.loanDebit).toBe(500_000);
    expect(result.totals.loanCredit).toBe(500_000);
  });

  it('deducts advance once for the remaining dues and never in the payroll voucher', () => {
    expect(by('موظف تجريبي أ').net).toBe(1_000_000);
    expect(by("موظف تجريبي ج").net).toBe(647_000);
    expect(result.payrollVoucher.some(l => l.statement.includes('سلفة'))).toBe(false);
    expect(result.totals.remaining).toBe(1_647_000);
  });
});
