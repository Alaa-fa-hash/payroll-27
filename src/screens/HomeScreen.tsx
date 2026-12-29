import React, {useState} from 'react';
import {Alert, Pressable, ScrollView, Text, View} from 'react-native';
import {useApp} from '../state/AppState';
import {Btn, Card, Note, Row, SectionTitle} from '../components/ui';
import {fmt, monthLabel} from '../domain/format';
import type {ColumnRule} from '../domain/types';
import {colors, font} from '../theme';

const CHIPS: {kind: ColumnRule['kind']; label: string; color: string}[] = [
  {kind: 'info', label: 'معلوماتي', color: colors.muted},
  {kind: 'entitlement', label: 'استحقاق', color: colors.header},
  {kind: 'deduction', label: 'حسم', color: colors.warning},
];

export const HomeScreen: React.FC = () => {
  const {accounts, report, result, importHr, importAccounts, month, year, columnRules, setColumnRule, busy, savedMonths} = useApp();
  const [lastMsg, setLastMsg] = useState<string | null>(null);
  const doImport = async (fn: () => Promise<string | null>) => {
    try {
      const msg = await fn();
      if (msg) setLastMsg(msg);
    } catch (e) {
      Alert.alert('خطأ', (e as Error).message);
    }
  };
  return (
    <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, paddingBottom: 24}} showsVerticalScrollIndicator>
      {lastMsg ? <Note tone="info">{lastMsg}</Note> : null}
      <Card accent={colors.navy}>
        <SectionTitle title="ترحيل الأعداد المالية" badge="٠" />
        <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8, lineHeight: 20}}>
          لا يمكن اعتماد أي سند قبل التصنيف، كل عمود مالي يُحسب أو يبقى معلوماتيًا.
        </Text>
        <Row label="الفترة المختارة" value={monthLabel(month, year)} strong />
        <Row label="الأشهر المحفوظة" value={savedMonths.length ? savedMonths.join('، ') : '—'} />
      </Card>

      <Card accent={colors.gold}>
        <SectionTitle title="١. تقرير HR الشهري" />
        <Row label="حالة التقرير" value={report ? `${report.employees.length} موظف — ${report.fileName}` : 'غير مستورد لهذا الشهر'} />
        <Row label="عمود السلف" value={report ? 'يُقرأ من «سلفة شهرية»' : '—'} />
        <View style={{marginTop: 10}}>
          <Btn label={report ? 'استبدال تقرير هذا الشهر' : 'استيراد تقرير HR'} onPress={() => doImport(importHr)} loading={busy === 'جارٍ قراءة تقرير HR...'} disabled={!!busy} />
        </View>
      </Card>

      <Card accent={colors.header}>
        <SectionTitle title="٢. دليل الحسابات" />
        {accounts ? (
          <>
            <Row label="محفوظ في التطبيق" value={accounts.fileName} />
            <Row label="تاريخ الاستيراد" value={new Date(accounts.importedAt).toLocaleString('ar-EG')} />
            <Row label="عدد الموظفين / القروض" value={`${Object.keys(accounts.employees).length} / ${Object.keys(accounts.loans).length}`} />
          </>
        ) : (
          <Note>لم يُحفظ دليل الحسابات بعد. استورده مرة واحدة، ويبقى داخل التطبيق دون إنترنت.</Note>
        )}
        <View style={{marginTop: 10}}>
          <Btn
            label={accounts ? 'استبدال دليل الحسابات' : 'استيراد دليل الحسابات'}
            variant={accounts ? 'ghost' : 'navy'}
            onPress={() => {
              if (accounts) {
                Alert.alert('استبدال دليل الحسابات', 'سيُستبدل الدليل المحفوظ بالملف الجديد.', [
                  {text: 'إلغاء', style: 'cancel'},
                  {text: 'اختيار الملف', onPress: () => doImport(() => importAccounts(true))},
                ]);
              } else {
                doImport(() => importAccounts(false));
              }
            }}
            loading={busy === 'جارٍ قراءة دليل الحسابات...' || busy === 'جارٍ استبدال دليل الحسابات...'}
            disabled={!!busy}
          />
        </View>
      </Card>

      {report?.unknownColumns.length ? (
        <Card>
          <SectionTitle title="٣. ترحيل الأعمدة المالية" />
          <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>أعمدة جديدة في تقرير HR لم تُحدد تلقائيًا. افتراضيًا تبقى معلوماتية.</Text>
          {report.unknownColumns.map(col => {
            const rule = columnRules[col];
            return (
              <View key={col} style={{marginBottom: 10}}>
                <Text style={{color: colors.navy, fontWeight: '700', marginBottom: 6}}>{col}</Text>
                <View style={{flexDirection: 'row', gap: 8}}>
                  {CHIPS.map(c => {
                    const active = (rule?.kind ?? 'info') === c.kind;
                    return (
                      <Pressable
                        key={c.kind}
                        onPress={() =>
                          setColumnRule(col, c.kind === 'info' ? {header: col, kind: 'info'} : {header: col, kind: c.kind})
                        }
                        style={{
                          paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16,
                          backgroundColor: active ? c.color : '#fff', borderWidth: 1, borderColor: c.color,
                        }}>
                        <Text style={{color: active ? '#fff' : c.color, fontWeight: '700', fontSize: font.small}}>{c.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
          <Text style={{color: colors.muted, fontSize: font.tiny}}>الاستحقاق يُرحّل إلى حساب العمولات والحوافز، والحسم إلى حساب حسم من الرواتب.</Text>
        </Card>
      ) : null}

      {result ? (
        <Card>
          <SectionTitle title="ملخص الشهر" />
          <Row label="سند الرواتب (مدين)" value={fmt(result.totals.payrollDebit)} />
          <Row label="سند باقي المستحقات" value={fmt(result.totals.remaining)} />
          <Row label="سند خصم القروض" value={fmt(result.totals.loanDebit)} />
          <Row label="مجموع الحسومات" value={fmt(result.totals.deductions)} />
          <Row label="صافي الشيكات" value={fmt(result.totals.net)} strong />
        </Card>
      ) : null}
      {result?.warnings.length ? <Note>{result.warnings.join('\n')}</Note> : null}
    </ScrollView>
  );
};
