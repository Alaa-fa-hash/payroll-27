import React, {useRef, useState} from 'react';
import {Alert, Dimensions, ScrollView, Text, View} from 'react-native';
import {captureRef} from 'react-native-view-shot';
import {useApp} from '../state/AppState';
import {Btn, Card, EmptyState, Note, Row, SectionTitle} from '../components/ui';
import {PayslipCard, PAYSLIP_WIDTH, payslipHeight} from '../components/PayslipCard';
import {fmt, monthLabel} from '../domain/format';
import {buildPayslips, writePayslipsWorkbookBase64} from '../domain/excel';
import {sharePng, shareWorkbook} from '../services/files';
import {colors, font} from '../theme';

export const PayslipsScreen: React.FC = () => {
  const {result, month, year, report} = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const exportRefs = useRef<Record<number, any>>({});
  const winWidth = Dimensions.get('window').width - 24;
  const scale = Math.min(1, winWidth / PAYSLIP_WIDTH);
  if (!result) return <EmptyState text="استورد تقرير HR أولًا لعرض شيكات القبض." />;
  const {payslips} = result;

  const exportAll = async () => {
    setBusy('جارٍ تصدير الصور...');
    try {
      for (let i = 0; i < payslips.length; i++) {
        const node = exportRefs.current[i];
        if (!node) continue;
        const b64 = await captureRef(node, {format: 'png', quality: 1, result: 'base64', width: PAYSLIP_WIDTH * 2, height: payslipHeight(payslips[i]) * 2});
        await sharePng(`شيك_${payslips[i].employee}_${monthLabel(month, year)}.png`, b64);
      }
    } catch (e) {
      Alert.alert('تعذّر تصدير الصور', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{flex: 1}}>
      <ScrollView style={{flex: 1}} contentContainerStyle={{padding: 12, flexGrow: 1}} showsVerticalScrollIndicator persistentScrollbar nestedScrollEnabled>
        <Card>
          <SectionTitle title="شيكات القبض" badge="٣" />
          <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>فيها تفصيل كل موظف: الراتب المقطوع، الاستحقاقات، الاستقطاعات، والسلفة والقرض.</Text>
          <Row label="عدد الشيكات" value={fmt(payslips.length)} />
          <Row label="إجمالي الصافي" value={fmt(result.totals.net)} strong />
        </Card>
        <Note tone="info">تُصدَّر الصور بدقة مضاعفة (1440px) عبر قائمة المشاركة في الجوال.</Note>
        <View style={{flexDirection: 'row', gap: 8, marginBottom: 12}}>
          <View style={{flex: 1}}><Btn label="تصدير الصور PNG" onPress={exportAll} loading={busy === 'جارٍ تصدير الصور...'} disabled={!!busy} /></View>
          <View style={{flex: 1}}>
            <Btn
              label="تصدير Excel"
              variant="navy"
              loading={busy === 'xlsx'}
              disabled={!!busy}
              onPress={async () => {
                setBusy('xlsx');
                try {
                  await shareWorkbook(`شيكات_القبض_${monthLabel(month, year)}.xlsx`, writePayslipsWorkbookBase64(buildPayslips(result, report?.fileName ?? '')));
                } catch (e) {
                  Alert.alert('تعذّر التصدير', (e as Error).message);
                } finally {
                  setBusy(null);
                }
              }}
            />
          </View>
        </View>
        {payslips.map((slip, i) => (
          <View key={slip.employee + i} style={{marginBottom: 14}}>
            <View style={{height: payslipHeight(slip, scale), width: PAYSLIP_WIDTH * scale, alignSelf: 'flex-start', overflow: 'hidden'}}>
              <View style={{position: 'absolute', top: -((payslipHeight(slip) * (1 - scale)) / 2), right: -((PAYSLIP_WIDTH * (1 - scale)) / 2), transform: [{scale}]}}>
                <View ref={r => { exportRefs.current[i] = r; }} collapsable={false} style={{backgroundColor: '#fff'}}>
                  <PayslipCard slip={slip} index={i + 1} month={month} year={year} />
                </View>
              </View>
            </View>
            <View style={{marginTop: 6}}>
              <Btn
                small
                variant="ghost"
                label="تصدير صورة هذا الشيك"
                disabled={!!busy}
                onPress={async () => {
                  setBusy('one');
                  try {
                    const node = exportRefs.current[i];
                    if (!node) return;
                    const b64 = await captureRef(node, {format: 'png', quality: 1, result: 'base64', width: PAYSLIP_WIDTH * 2, height: payslipHeight(slip) * 2});
                    await sharePng(`شيك_${slip.employee}_${monthLabel(month, year)}.png`, b64);
                  } catch (e) {
                    Alert.alert('تعذّر التصدير', (e as Error).message);
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </View>
          </View>
        ))}
        <Text style={{height: 1}}>{''}</Text>
      </ScrollView>
    </View>
  );
};
