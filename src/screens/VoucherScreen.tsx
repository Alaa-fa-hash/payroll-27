import React, {useState} from 'react';
import {Alert, Text, View} from 'react-native';
import {useApp} from '../state/AppState';
import {ActionBar, Btn, Card, EmptyState, Note, Row, SectionTitle, Table, HScrollTable} from '../components/ui';
import {monthLabel, fmt} from '../domain/format';
import {buildNetComparisons} from '../domain/engine';
import {writeWorkbookBase64, buildPayrollVoucher, buildRemainingDues, buildLoanVoucher} from '../domain/excel';
import {shareWorkbook} from '../services/files';
import type {MonthResult} from '../domain/types';
import {colors, font} from '../theme';

type Kind = 'payroll' | 'remaining' | 'loans';

const CONFIG: Record<Kind, {title: string; file: string; lines: (r: MonthResult) => MonthResult['payrollVoucher']; note: string}> = {
  payroll: {title: 'سند قيد الرواتب', file: 'سند_الرواتب', lines: r => r.payrollVoucher, note: 'لا تدخل السلف في سند الرواتب؛ تُخصم في شيكات القبض وباقي المستحقات فقط.'},
  remaining: {title: 'سند باقي المستحقات', file: 'سند_باقي_المستحقات', lines: r => r.remainingDues, note: 'الباقي بعد خصم السلفة والقرض الشهري عن كل موظف.'},
  loans: {title: 'سند خصم القروض الشهرية', file: 'سند_خصم_القروض', lines: r => r.loanVoucher, note: 'من حساب الموظف إلى حساب القرض حسب دليل الحسابات المحفوظ.'},
};

export const VoucherScreen: React.FC<{kind: Kind}> = ({kind}) => {
  const {result, month, year, report} = useApp();
  const [busy, setBusy] = useState(false);
  const cfg = CONFIG[kind];
  if (!result) return <View style={{padding: 12, paddingBottom: 24}}><EmptyState text="استورد تقرير HR أولًا لعرض السند." /></View>;
  const lines = cfg.lines(result);
  const debit = lines.reduce((s, l) => s + l.debit, 0);
  const credit = lines.reduce((s, l) => s + l.credit, 0);
  const comparisons = kind === 'remaining' ? buildNetComparisons(result) : [];
  const differences = comparisons.filter(c => c.difference !== 0);
  const totalHrNet = comparisons.reduce((s, c) => s + c.hrNet, 0);
  const totalAppNet = comparisons.reduce((s, c) => s + c.appNet, 0);
  const totalSignedDifference = comparisons.reduce((s, c) => s + c.difference, 0);
  const totalAbsoluteDifference = comparisons.reduce((s, c) => s + c.absoluteDifference, 0);
  const exportXlsx = async () => {
    setBusy(true);
    try {
      const builder = kind === 'payroll' ? buildPayrollVoucher : kind === 'remaining' ? buildRemainingDues : buildLoanVoucher;
      await shareWorkbook(`${cfg.file}_${monthLabel(month, year)}.xlsx`, writeWorkbookBase64(builder(result, report?.fileName ?? '')));
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View>
      <ActionBar>
        <Btn small style={{minWidth: 180, maxWidth: '100%'}} label={kind === 'remaining' ? 'تصدير السند والفروقات إلى Excel' : 'تصدير السند إلى Excel'} onPress={exportXlsx} loading={busy} />
      </ActionBar>
      <View style={{padding: 12, paddingBottom: 24}}>
      <Card>
        <SectionTitle title={cfg.title} badge="١" />
        <Row label="الفترة" value={monthLabel(month, year)} />
        <Row label="عدد الأسطر" value={fmt(lines.length)} />
        <Row label="إجمالي المدين" value={fmt(debit)} />
        <Row label="إجمالي الدائن" value={fmt(credit)} strong valueColor={debit === credit ? colors.success : colors.warning} />
      </Card>
      <Note tone="info">{cfg.note}</Note>
      {kind === 'remaining' ? (
        <Card accent={differences.length ? colors.warning : colors.success}>
          <SectionTitle title="مقارنة صافي HR مع التطبيق" />
          {!comparisons.length ? (
            <Note tone="info">لا توجد قيم في عمود «الراتب الصافي» في تقرير HR لإجراء المقارنة.</Note>
          ) : (
            <>
              <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>
                الفرق = صافي التطبيق − صافي HR. يعرض الجدول الموظفين الذين لديهم قيمة صافي في HR.
              </Text>
              <Row label="عدد الموظفين المفحوصين" value={fmt(comparisons.length)} />
              <Row label="عدد الموظفين المختلفين" value={fmt(differences.length)} strong valueColor={differences.length ? colors.warning : colors.success} />
              <Row label="إجمالي الفروقات المطلقة" value={fmt(totalAbsoluteDifference)} strong valueColor={totalAbsoluteDifference ? colors.warning : colors.success} />
              <Row label="صافي الفروقات (التطبيق − HR)" value={fmt(totalSignedDifference)} />
              {differences.length ? (
                <Note>تنبيه: يوجد اختلاف في صافي الراتب لدى {fmt(differences.length)} موظف. إجمالي الفروقات المطلقة لا يلغي الزيادة والنقصان بين الموظفين.</Note>
              ) : (
                <Note tone="info">لا توجد فروقات بين صافي HR وصافي التطبيق للموظفين المفحوصين.</Note>
              )}
              <HScrollTable>
                <View style={{minWidth: 540}}>
                  <Table
                    headers={['الموظف', 'صافي HR', 'صافي التطبيق', 'الفرق (التطبيق − HR)']}
                    widths={[150, 110, 120, 160]}
                    moneyCols={[1, 2, 3]}
                    rows={comparisons.map(c => [c.employee, c.hrNet, c.appNet, c.difference])}
                    footer={['المجموع', totalHrNet, totalAppNet, totalSignedDifference]}
                  />
                </View>
              </HScrollTable>
            </>
          )}
        </Card>
      ) : null}
      {result.warnings.length ? <Note>{result.warnings.slice(0, 4).join('\n')}</Note> : null}
      <HScrollTable>
        <View style={{minWidth: 700}}>
          <Table
            headers={['رمز الحساب', 'مدين', 'دائن', 'البيان', 'اسم الحساب']}
            widths={[90, 110, 110, 270, 150]}
            moneyCols={[1, 2]}
            rows={lines.map(l => [l.code, l.debit, l.credit, l.statement, l.name])}
            footer={['المجموع', debit, credit, '', '']}
          />
        </View>
      </HScrollTable>
      <Text style={{color: colors.muted, fontSize: font.tiny, marginTop: 8, textAlign: 'center'}}>يمرّر كملف .xlsx عبر المشاركة إلى الأمين أو التخزين.</Text>
      </View>
    </View>
  );
};
