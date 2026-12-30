import {buildNetComparisons, computeMonth} from '../src/domain/engine';
import {parseHrRows} from '../src/domain/hr';
import {parseAccountRows} from '../src/domain/accounts';
import {payslipDisplayLabel, roundCash} from '../src/domain/format';
import {buildPayslips, buildRemainingDues} from '../src/domain/excel';

const header = ['رمز الموظف', 'الراتب المستحق', 'اسم الموظف', 'الراتب المقطوع', 'التعويضات', 'إجمالي الراتب', 'سلفة شهرية', 'أيام غياب غير مبرر', 'تاخير غير مبرر', 'بدل مواصلات', 'مكافأة عدم تأخر', 'مكافأة عدم غياب', 'قرض على الراتب', 'عمولات بيع', 'بدل مكالمات جوال', 'حوافز', 'الراتب الصافي', 'حسم مكافأة عدم تأخر', 'حسم مكافأة عدم غياب'];
const rows = [
  header,
  ['1', 1000000, 'موظف تجريبي أ', 1000000, 0, 1200000, 200000, 0, 0, 0, 100000, 100000, 0, 0, 0, 0, 1000000, 0, 0],
  ['2', 0, 'موظف تجريبي ب', 1000000, 0, 1000000, 3000000, 100000, 54_500, 0, 100000, 100000, 500000, 0, 0, 0, 0, 100000, 100000],
  ['3', 0, 'موظف تجريبي ج', 1000000, 0, 1000000, 0, 700000, 0, 347000, 0, 0, 0, 0, 0, 0, 650000, 0, 0],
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

  it('compares HR net with the app net and totals absolute differences without cancellation', () => {
    const comparisons = buildNetComparisons(result);
    expect(comparisons).toHaveLength(3);
    expect(comparisons.find(c => c.employee === 'موظف تجريبي أ')?.difference).toBe(0);
    expect(comparisons.find(c => c.employee === 'موظف تجريبي ج')).toMatchObject({
      hrNet: 650_000,
      appNet: 647_000,
      difference: -3_000,
      absoluteDifference: 3_000,
    });
    expect(comparisons.reduce((sum, c) => sum + c.absoluteDifference, 0)).toBe(3_000);
  });

  it('ignores a blank HR net cell instead of reporting a false zero mismatch', () => {
    const blankNetReport = parseHrRows([
      ['رمز الموظف', 'اسم الموظف', 'الراتب الصافي', 'الراتب المقطوع'],
      ['4', 'موظف دون صافي HR', '', 500_000],
    ], 'blank.xlsx', 'Report');
    const blankNetResult = computeMonth({report: blankNetReport, accounts: null, month: 1, year: 2030});
    expect(buildNetComparisons(blankNetResult)).toHaveLength(0);
  });

  it('exports remaining dues and net comparison as exactly two sheets with live difference formulas', () => {
    const workbook = buildRemainingDues(result, 'synthetic.xlsx');
    expect(workbook.SheetNames).toEqual(['سند باقي المستحقات', 'فروقات HR والتطبيق']);
    const comparisonSheet = workbook.Sheets['فروقات HR والتطبيق'];
    expect(comparisonSheet.D6).toMatchObject({v: -3_000, f: 'C6-B6'});
    expect(comparisonSheet.E6).toMatchObject({v: 3_000, f: 'ABS(D6)'});
    expect(comparisonSheet.E8).toMatchObject({v: 3_000, f: 'SUM(E4:E6)'});
  });

  it('uses concise receipt labels in Excel and keeps totals and net as live formulas', () => {
    expect(payslipDisplayLabel('السلفة الشهرية المسحوبة')).toBe('سلفة');
    expect(payslipDisplayLabel('حسم غياب غير مبرر')).toBe('غياب');
    expect(payslipDisplayLabel('حسم تأخير غير مبرر')).toBe('تأخير');
    expect(payslipDisplayLabel('قرض على الراتب')).toBe('قرض');
    expect(payslipDisplayLabel('عمولات بيع')).toBe('عمولات بيع');

    const workbook = buildPayslips(result, 'synthetic.xlsx');
    const sheet = workbook.Sheets['شيكات 1-3'];
    const values = Object.values(sheet).filter(cell => cell && typeof cell === 'object' && 'v' in cell).map(cell => (cell as {v: unknown}).v);
    expect(values).toContain('سلفة');
    expect(values).toContain('غياب');
    expect(values).toContain('تأخير');
    expect(values).not.toContain('السلفة الشهرية المسحوبة');
    const formulas = Object.values(sheet).filter(cell => cell && typeof cell === 'object' && 'f' in cell).map(cell => (cell as {f: string}).f);
    expect(formulas.some(formula => formula.startsWith('SUM(C'))).toBe(true);
    expect(formulas.some(formula => formula.startsWith('SUM(F'))).toBe(true);
    expect(formulas.some(formula => formula.startsWith('MAX(0,C'))).toBe(true);
  });
});
