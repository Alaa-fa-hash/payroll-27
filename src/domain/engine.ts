import {monthLabel, roundCash} from './format';
import {nameKey} from './normalize';
import type {
  AccountDirectory, ComputedEmployee, DeductionLine, Employee, HrReport, Line, MonthResult, NetComparison, Payslip, PayslipItem,
} from './types';

interface EngineInput {
  report: HrReport;
  accounts: AccountDirectory | null;
  month: number;
  year: number;
}

/** Compare the displayed app net with HR net, ignoring blank HR cells. */
export const buildNetComparisons = (result: MonthResult): NetComparison[] =>
  result.employees.flatMap(row => {
    // Older saved reports do not have hrNetPresent; treat their zero values as blank for compatibility.
    const hasHrNet = row.emp.hrNetPresent ?? (row.emp.hrNet !== 0);
    if (!hasHrNet) return [];
    const hrNet = roundCash(row.emp.hrNet);
    const appNet = roundCash(row.net);
    const difference = appNet - hrNet;
    return [{employee: row.emp.name, hrNet, appNet, difference, absoluteDifference: Math.abs(difference)}];
  });

export const computeMonth = ({report, accounts, month, year}: EngineInput): MonthResult => {
  const period = `شهر ${monthLabel(month, year)}`;
  const warnings: string[] = [];
  const posting = accounts?.posting ?? {
    salary: {code: '411000', name: 'الرواتب والأجور المقطوعة'},
    allowance: {code: '411001', name: 'التعويضات والبدلات'},
    commission: {code: '411002', name: 'العمولات والحوافز'},
    bonus: {code: '411003', name: 'الإضافي والإجازات والمكافآت والهدايا'},
    deduction: {code: '41101', name: 'حسم من الرواتب'},
    payable: {code: '21128', name: 'رواتب وأجور وتعويضات وبدلات وحوافز مستحقة الدفع'},
  };
  const rows: ComputedEmployee[] = report.employees.map(emp => {
    const acc = accounts?.employees[nameKey(emp.name)] ?? null;
    const loanAcc = accounts?.loans[nameKey(emp.name)] ?? null;
    const late = roundCash(emp.late);
    const absence = roundCash(emp.absence);
    const salaryBase = roundCash(emp.base) - absence - late;
    const bonusNoLateNet = Math.max(0, roundCash(emp.bonusNoLate) - roundCash(emp.dedBonusNoLate));
    const bonusNoAbsenceNet = Math.max(0, roundCash(emp.bonusNoAbsence) - roundCash(emp.dedBonusNoAbsence));
    const extraEnt = emp.extraEntitlements.reduce((s, l) => s + roundCash(l.amount), 0);
    const extraDed = emp.extraDeductions.reduce((s, l) => s + roundCash(l.amount), 0);
    const transport = roundCash(emp.transport);
    const voucherEntitlements = salaryBase + transport + bonusNoLateNet + bonusNoAbsenceNet + extraEnt;
    const hrDue = roundCash(emp.hrSalaryDue);
    const reportEntitlements = (hrDue || salaryBase) + transport + bonusNoLateNet + bonusNoAbsenceNet + extraEnt;
    const loan = roundCash(emp.loan);
    const advance = roundCash(emp.advance);
    const deductions = loan + absence + late + advance + extraDed;
    // Reference rule: salary due after advance and loan only (absence/late are already netted in salaryBase).
    const net = Math.max(0, voucherEntitlements - loan - advance);
    if (!acc) warnings.push(`لا يوجد حساب شخصي للموظف «${emp.name}» في دليل الحسابات.`);
    if (loan > 0 && !loanAcc) warnings.push(`لا يوجد حساب قرض للموظف «${emp.name}» في دليل الحسابات.`);
    if (hrDue && hrDue !== salaryBase) {
      warnings.push(`الراتب المستحق في HR (${hrDue}) يختلف عن الراتب المحتسب (${salaryBase}) للموظف «${emp.name}».`);
    }
    return {emp, accountCode: acc?.code ?? null, loanAccountCode: loanAcc?.code ?? null, salaryBase,
      bonusNoLateNet, bonusNoAbsenceNet, voucherEntitlements, reportEntitlements, deductions, net};
  });

  const payrollVoucher: Line[] = [];
  const loanVoucher: Line[] = [];
  const remainingDues: Line[] = [];
  const deductions: DeductionLine[] = [];
  const payslips: Payslip[] = [];

  rows.forEach(row => {
    const {emp} = row;
    const accCode = row.accountCode ?? '—';
    const accName = row.accountCode ? (accounts?.employees[nameKey(emp.name)]?.name ?? emp.name) : emp.name;
    const debit: {code: string; name: string; amount: number; label: string}[] = [];
    const creditEmployee: {amount: number; label: string}[] = [];
    const credits: {code: string; name: string; amount: number; label: string}[] = [];
    if (roundCash(emp.base) > 0) {
      debit.push({code: posting.salary.code, name: posting.salary.name, amount: roundCash(emp.base), label: 'راتب'});
      creditEmployee.push({amount: row.salaryBase, label: 'راتب'});
    }
    if (emp.transport > 0) {
      debit.push({code: posting.allowance.code, name: posting.allowance.name, amount: roundCash(emp.transport), label: 'بدل مواصلات'});
      creditEmployee.push({amount: roundCash(emp.transport), label: 'بدل مواصلات'});
    }
    if (row.bonusNoLateNet > 0) {
      debit.push({code: posting.bonus.code, name: posting.bonus.name, amount: row.bonusNoLateNet, label: 'مكافأة عدم تأخر'});
      creditEmployee.push({amount: row.bonusNoLateNet, label: 'مكافأة عدم تأخر'});
    }
    if (row.bonusNoAbsenceNet > 0) {
      debit.push({code: posting.bonus.code, name: posting.bonus.name, amount: row.bonusNoAbsenceNet, label: 'مكافأة عدم غياب'});
      creditEmployee.push({amount: row.bonusNoAbsenceNet, label: 'مكافأة عدم غياب'});
    }
    emp.extraEntitlements.forEach(l => {
      const code = l.debitCode || posting.commission.code;
      const name = l.debitName || posting.commission.name;
      const amount = roundCash(l.amount);
      debit.push({code, name, amount, label: l.label});
      creditEmployee.push({amount, label: l.label});
    });
    if (roundCash(emp.absence) > 0) credits.push({code: posting.deduction.code, name: posting.deduction.name, amount: roundCash(emp.absence), label: 'حسم غياب غير مبرر'});
    if (roundCash(emp.late) > 0) credits.push({code: posting.deduction.code, name: posting.deduction.name, amount: roundCash(emp.late), label: 'حسم تأخير غير مبرر'});
    emp.extraDeductions.forEach(l => {
      const code = l.debitCode || posting.deduction.code;
      const name = l.debitName || posting.deduction.name;
      credits.push({code, name, amount: roundCash(l.amount), label: l.label});
    });

    // Statement wording follows the Amine reference: "دفعة X ..." for debits, "إثبات X ..." for employee credits,
    // and "إثبات حسم X ..." for deduction credits.
    debit.forEach(d => payrollVoucher.push({
      code: d.code, name: d.name, debit: d.amount, credit: 0, employee: emp.name,
      statement: d.label === 'راتب'
        ? `دفعة راتب الموظف ${emp.name} عن ${period}`
        : `دفعة ${d.label} للموظف ${emp.name} عن ${period}`,
    }));
    creditEmployee.forEach(c => payrollVoucher.push({
      code: accCode, name: accName, debit: 0, credit: c.amount, employee: emp.name,
      statement: c.label === 'راتب'
        ? `إثبات راتب الموظف ${emp.name} عن ${period}`
        : `إثبات ${c.label} للموظف ${emp.name} عن ${period}`,
    }));
    credits.forEach(c => payrollVoucher.push({
      code: c.code, name: c.name, debit: 0, credit: c.amount, employee: emp.name,
      statement: `إثبات ${c.label} للموظف ${emp.name} عن ${period}`,
    }));

    const loan = roundCash(emp.loan);
    if (loan > 0) {
      loanVoucher.push({code: accCode, name: accName, debit: loan, credit: 0, employee: emp.name,
        statement: `حسم دفعة من قرض ${emp.name} عن ${period}`});
      loanVoucher.push({code: row.loanAccountCode ?? '—',
        name: accounts?.loans[nameKey(emp.name)]?.name ?? `قرض ${emp.name}`, debit: 0, credit: loan, employee: emp.name,
        statement: `حسم دفعة من قرض ${emp.name} عن ${period}`});
    }

    if (row.net > 0) {
      remainingDues.push({code: posting.payable.code, name: posting.payable.name, debit: row.net, credit: 0, employee: emp.name,
        statement: `باقي مستحق راتب الموظف ${emp.name} ل${period}`});
      remainingDues.push({code: accCode, name: accName, debit: 0, credit: row.net, employee: emp.name,
        statement: `باقي مستحق راتب الموظف ${emp.name} ل${period}`});
    }

    if (loan > 0) deductions.push({employee: emp.name, label: 'قرض على الراتب', amount: loan});
    if (roundCash(emp.absence) > 0) deductions.push({employee: emp.name, label: 'حسم غياب غير مبرر', amount: roundCash(emp.absence)});
    if (roundCash(emp.late) > 0) deductions.push({employee: emp.name, label: 'حسم تأخير غير مبرر', amount: roundCash(emp.late)});
    if (roundCash(emp.advance) > 0) deductions.push({employee: emp.name, label: 'السلفة الشهرية المسحوبة', amount: roundCash(emp.advance)});
    emp.extraDeductions.forEach(l => deductions.push({employee: emp.name, label: l.label, amount: roundCash(l.amount)}));

    const ent: PayslipItem[] = [{label: 'الراتب المقطوع', amount: roundCash(emp.base)}];
    if (row.bonusNoLateNet > 0) ent.push({label: 'مكافأة عدم تأخر', amount: row.bonusNoLateNet});
    if (row.bonusNoAbsenceNet > 0) ent.push({label: 'مكافأة عدم غياب', amount: row.bonusNoAbsenceNet});
    if (roundCash(emp.transport) > 0) ent.push({label: 'بدل مواصلات', amount: roundCash(emp.transport)});
    emp.extraEntitlements.forEach(l => ent.push({label: l.label, amount: roundCash(l.amount)}));
    const ded: PayslipItem[] = [];
    if (loan > 0) ded.push({label: 'قرض على الراتب', amount: loan});
    if (roundCash(emp.absence) > 0) ded.push({label: 'حسم غياب غير مبرر', amount: roundCash(emp.absence)});
    if (roundCash(emp.late) > 0) ded.push({label: 'حسم تأخير غير مبرر', amount: roundCash(emp.late)});
    if (roundCash(emp.advance) > 0) ded.push({label: 'السلفة الشهرية المسحوبة', amount: roundCash(emp.advance)});
    emp.extraDeductions.forEach(l => ded.push({label: l.label, amount: roundCash(l.amount)}));
    const totalEntitlements = ent.reduce((s, x) => s + x.amount, 0);
    const totalDeductions = ded.reduce((s, x) => s + x.amount, 0);
    const payslip: Payslip = {employee: emp.name, accountCode: accCode, entitlements: ent, deductions: ded,
      totalEntitlements, totalDeductions, net: Math.max(0, totalEntitlements - totalDeductions)};
    payslips.push(payslip);
  });

  const sum = (lines: Line[], key: 'debit' | 'credit') => lines.reduce((s, l) => s + l[key], 0);
  const totals = {
    payrollDebit: sum(payrollVoucher, 'debit'),
    payrollCredit: sum(payrollVoucher, 'credit'),
    loanDebit: sum(loanVoucher, 'debit'),
    loanCredit: sum(loanVoucher, 'credit'),
    remaining: sum(remainingDues, 'debit'),
    deductions: deductions.reduce((s, d) => s + d.amount, 0),
    entitlements: rows.reduce((s, r) => s + r.reportEntitlements, 0),
    net: payslips.reduce((s, p) => s + p.net, 0),
  };
  if (totals.payrollDebit !== totals.payrollCredit) warnings.push('سند الرواتب غير متوازن: المدين لا يساوي الدائن.');
  if (totals.loanDebit !== totals.loanCredit) warnings.push('سند خصم القروض غير متوازن.');
  return {month, year, employees: rows, payrollVoucher, remainingDues, loanVoucher, deductions, payslips, warnings, totals};
};

export type {Employee};
