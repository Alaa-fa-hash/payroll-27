import React, {useState} from 'react';
import {Alert, ScrollView, Text, View} from 'react-native';
import {useApp} from '../state/AppState';
import {ActionBar, Btn, Card, EmptyState, Note, Row, SectionTitle, Table, HScrollTable} from '../components/ui';
import {monthLabel, fmt} from '../domain/format';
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
  if (!result) return <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, flexGrow: 1}}><EmptyState text="استورد تقرير HR أولًا لعرض السند." /></ScrollView>;
  const lines = cfg.lines(result);
  const debit = lines.reduce((s, l) => s + l.debit, 0);
  const credit = lines.reduce((s, l) => s + l.credit, 0);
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
    <View style={{flex: 1, minHeight: 0, overflow: 'hidden'}}>
      <ActionBar>
        <Btn small style={{minWidth: 180, maxWidth: '100%'}} label="تصدير السند إلى Excel" onPress={exportXlsx} loading={busy} />
      </ActionBar>
      <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, paddingBottom: 24}} showsVerticalScrollIndicator>
      <Card>
        <SectionTitle title={cfg.title} badge="١" />
        <Row label="الفترة" value={monthLabel(month, year)} />
        <Row label="عدد الأسطر" value={fmt(lines.length)} />
        <Row label="إجمالي المدين" value={fmt(debit)} />
        <Row label="إجمالي الدائن" value={fmt(credit)} strong valueColor={debit === credit ? colors.success : colors.warning} />
      </Card>
      <Note tone="info">{cfg.note}</Note>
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
      </ScrollView>
    </View>
  );
};
