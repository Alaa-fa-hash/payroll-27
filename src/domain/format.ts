export const MONTHS = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
] as const;

export const roundCash = (value: number): number => Math.round((value || 0) / 1000) * 1000;

export const toNumber = (value: unknown): number => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[,٬\sل.سس]/g, '').replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

export const fmt = (value: number): string =>
  Math.round(value || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export const fmtMoney = (value: number): string => `${fmt(value)} ل.س`;

/** Short labels used only on payslip cards, exported images, and payslip Excel sheets. */
export const payslipDisplayLabel = (label: string): string => {
  const shortLabels: Record<string, string> = {
    'قرض على الراتب': 'قرض',
    'حسم غياب غير مبرر': 'غياب',
    'حسم تأخير غير مبرر': 'تأخير',
    'السلفة الشهرية المسحوبة': 'سلفة',
  };
  return shortLabels[label] ?? label;
};

export const monthLabel = (month: number, year: number): string =>
  `${MONTHS[Math.max(0, Math.min(11, month - 1))]} ${year}`;

export const pad2 = (n: number): string => (n < 10 ? `0${n}` : `${n}`);
