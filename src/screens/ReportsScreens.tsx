import React, {useState} from 'react';
import {Alert, ScrollView, Text, View} from 'react-native';
import {useApp} from '../state/AppState';
import {ActionBar, Btn, Card, EmptyState, Row, SectionTitle, Table, HScrollTable} from '../components/ui';
import {fmt, monthLabel} from '../domain/format';
import {buildDeductionsReport, buildEntitlementsReport, writeWorkbookBase64} from '../domain/excel';
import {shareWorkbook} from '../services/files';
import {colors, font} from '../theme';

const useExport = (name: string, builder: () => {base64: string} | null) => {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const out = builder();
      if (out) await shareWorkbook(name, out.base64);
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return {busy, run};
};

export const EntitlementsScreen: React.FC = () => {
  const {result, month, year, report} = useApp();
  const {busy, run} = useExport(`صافي_راتب_الموظفين_${monthLabel(month, year)}.xlsx`, () =>
    result ? {base64: writeWorkbookBase64(buildEntitlementsReport(result, report?.fileName ?? ''))} : null);
  if (!result) return <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, flexGrow: 1}}><EmptyState text="استورد تقرير HR أولًا." /></ScrollView>;
  const rows = result.employees.flatMap(r => {
    const slip = result.payslips.find(p => p.employee === r.emp.name)!;
    const extras = slip.entitlements.slice(1);
    const hrDue = r.reportEntitlements - extras.reduce((s, x) => s + x.amount, 0);
    return [
      [r.emp.name, fmt(r.reportEntitlements), fmt(hrDue), 'الراتب المستحق حسب HR'],
      ...extras.map(x => ['', '', fmt(x.amount), x.label]),
    ];
  });
  const total = result.employees.reduce((s, r) => s + r.reportEntitlements, 0);
  return (
    <View style={{flex: 1, minHeight: 0, overflow: 'hidden'}}>
      <ActionBar>
        <Btn small style={{minWidth: 210, maxWidth: '100%'}} label="تصدير صافي راتب الموظفين" onPress={run} loading={busy} />
      </ActionBar>
      <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, paddingBottom: 24}} showsVerticalScrollIndicator>
      <Card>
        <SectionTitle title="صافي راتب الموظفين" badge="٥" />
        <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>ما استحقه الموظف فعليًا هذا الشهر حسب تقرير HR، بغض النظر عن راتبه وقبضاته.</Text>
        <Row label="الفترة" value={monthLabel(month, year)} />
        <Row label="المجموع" value={fmt(total)} strong />
      </Card>
      <HScrollTable>
        <View style={{minWidth: 520}}>
          <Table headers={['الموظف', 'الإجمالي', 'تفصيلي', 'البيان']} widths={[150, 110, 110, 150]} moneyCols={[1, 2]} rows={rows} footer={['المجموع', fmt(total), '', '']} />
        </View>
      </HScrollTable>
      </ScrollView>
    </View>
  );
};

export const DeductionsScreen: React.FC = () => {
  const {result, month, year, report} = useApp();
  const {busy, run} = useExport(`تقرير_الحسومات_${monthLabel(month, year)}.xlsx`, () =>
    result ? {base64: writeWorkbookBase64(buildDeductionsReport(result, report?.fileName ?? ''))} : null);
  if (!result) return <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, flexGrow: 1}}><EmptyState text="استورد تقرير HR أولًا." /></ScrollView>;
  const totals = new Map<string, number>();
  result.deductions.forEach(d => totals.set(d.employee, (totals.get(d.employee) ?? 0) + d.amount));
  const sum = result.deductions.reduce((s, d) => s + d.amount, 0);
  return (
    <View style={{flex: 1, minHeight: 0, overflow: 'hidden'}}>
      <ActionBar>
        <Btn small style={{minWidth: 190, maxWidth: '100%'}} label="تصدير تقرير الحسومات" onPress={run} loading={busy} />
      </ActionBar>
      <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, paddingBottom: 24}} showsVerticalScrollIndicator>
      <Card>
        <SectionTitle title="تقرير الحسومات والاستقطاعات" badge="٦" />
        <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>كل ما يُحسم على كل موظف: القرض، الغياب، التأخير، والسلفة الشهرية، مع إجمالي الحسومات.</Text>
        <Row label="الفترة" value={monthLabel(month, year)} />
        <Row label="المجموع الكلي" value={fmt(sum)} strong />
      </Card>
      <HScrollTable>
        <View style={{minWidth: 560}}>
          <Table
            headers={['الموظف', 'بيان الحسم', 'قيمة الحسم', 'إجمالي حسومات الموظف']}
            widths={[140, 160, 110, 130]}
            moneyCols={[2, 3]}
            rows={result.deductions.map(d => [d.employee, d.label, d.amount, totals.get(d.employee) ?? 0])}
            footer={['المجموع', '', sum, sum]}
          />
        </View>
      </HScrollTable>
      </ScrollView>
    </View>
  );
};
