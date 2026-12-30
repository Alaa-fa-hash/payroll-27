export type ColumnKind = 'info' | 'entitlement' | 'deduction';

export interface ColumnRule {
  header: string;
  kind: ColumnKind;
  /** For non-info kinds: which posting account to use, or 'auto' (commission for entitlement, deduction for deduction). */
  account?: 'salary' | 'allowance' | 'bonus' | 'commission' | 'deduction' | 'payable' | 'custom';
  customCode?: string;
  customName?: string;
}

export interface ExtraLine {
  label: string;
  amount: number;
  debitCode: string;
  debitName: string;
}

export interface Employee {
  id: string;
  name: string;
  base: number;
  compensation: number;
  totalSalary: number;
  hrSalaryDue: number;
  advance: number;
  absence: number;
  late: number;
  transport: number;
  bonusNoLate: number;
  bonusNoAbsence: number;
  loan: number;
  hrNet: number;
  /** False when the HR net cell was blank; optional for compatibility with previously saved reports. */
  hrNetPresent?: boolean;
  dedBonusNoLate: number;
  dedBonusNoAbsence: number;
  commission: number;
  phone: number;
  incentive: number;
  extraEntitlements: ExtraLine[];
  extraDeductions: ExtraLine[];
}

export interface NetComparison {
  employee: string;
  hrNet: number;
  appNet: number;
  difference: number;
  absoluteDifference: number;
}

export interface HrReport {
  employees: Employee[];
  unknownColumns: string[];
  fileName: string;
  sheetName: string;
}

export interface PostingAccount {
  key: 'salary' | 'allowance' | 'bonus' | 'commission' | 'deduction' | 'payable';
  code: string;
  name: string;
}

export interface AccountDirectory {
  posting: Record<PostingAccount['key'], { code: string; name: string }>;
  employees: Record<string, { code: string; name: string }>; // keyed by nameKey
  loans: Record<string, { code: string; name: string }>; // keyed by nameKey of employee name
  all: { code: string; name: string }[];
  fileName: string;
  sheetName: string;
  importedAt: string;
  rowCount: number;
}

export interface Line {
  code: string;
  name: string;
  debit: number;
  credit: number;
  statement: string;
  employee: string;
}

export interface PayslipItem {
  label: string;
  amount: number;
}

export interface Payslip {
  employee: string;
  accountCode: string;
  entitlements: PayslipItem[];
  deductions: PayslipItem[];
  totalEntitlements: number;
  totalDeductions: number;
  net: number;
}

export interface DeductionLine {
  employee: string;
  label: string;
  amount: number;
}

export interface ComputedEmployee {
  emp: Employee;
  accountCode: string | null;
  loanAccountCode: string | null;
  salaryBase: number; // round(base - absence - late)
  bonusNoLateNet: number; // max(0, K - R)
  bonusNoAbsenceNet: number; // max(0, L - S)
  voucherEntitlements: number;
  reportEntitlements: number;
  deductions: number; // loan + absence + late + advance
  net: number; // max(0, voucherEntitlements - deductions)
}

export interface MonthResult {
  month: number;
  year: number;
  employees: ComputedEmployee[];
  payrollVoucher: Line[];
  remainingDues: Line[];
  loanVoucher: Line[];
  deductions: DeductionLine[];
  payslips: Payslip[];
  warnings: string[];
  totals: {
    payrollDebit: number;
    payrollCredit: number;
    loanDebit: number;
    loanCredit: number;
    remaining: number;
    deductions: number;
    entitlements: number;
    net: number;
  };
}
