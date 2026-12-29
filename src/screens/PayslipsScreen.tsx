import React, {useRef, useState} from 'react';
import {Alert, Dimensions, ScrollView, Text, View} from 'react-native';
import {captureRef} from 'react-native-view-shot';
import {useApp} from '../state/AppState';
import {ActionBar, Btn, Card, EmptyState, Row, SectionTitle} from '../components/ui';
import {PayslipCard, PAYSLIP_EXPORT_SCALE, PAYSLIP_WIDTH, payslipHeight} from '../components/PayslipCard';
import {fmt, monthLabel} from '../domain/format';
import {buildPayslips, writePayslipsWorkbookBase64} from '../domain/excel';
import {sharePng, shareWorkbook} from '../services/files';
import {colors, font} from '../theme';

export const PayslipsScreen: React.FC = () => {
  const {result, month, year, report} = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const exportRefs = useRef<Record<number, any>>({});
  const exportSizes = useRef<Record<number, {width: number; height: number}>>({});
  const cardWidth = Math.max(1, Dimensions.get('window').width - 48);
  const scale = Math.min(1, cardWidth / PAYSLIP_WIDTH);
  if (!result) return <ScrollView style={{flex: 1, minHeight: 0}} contentContainerStyle={{padding: 12, flexGrow: 1}}><EmptyState text="استورد تقرير HR أولًا لعرض شيكات القبض." /></ScrollView>;
  const {payslips} = result;

  const exportPng = async (i: number) => {
    const slip = payslips[i];
    const node = exportRefs.current[i];
    if (!node) return;
    const displayWidth = PAYSLIP_WIDTH * scale;
    const measured = exportSizes.current[i];
    const captureWidth = PAYSLIP_WIDTH * PAYSLIP_EXPORT_SCALE;
    const displayHeight = measured?.height ?? payslipHeight(slip, scale);
    const measuredWidth = measured?.width ?? displayWidth;
    const b64 = await captureRef(node, {
      format: 'png',
      quality: 1,
      result: 'base64',
      width: captureWidth,
      height: Math.round(displayHeight * captureWidth / measuredWidth),
    });
    await sharePng(`شيك_${slip.employee}_${monthLabel(month, year)}.png`, b64);
  };

  const exportAll = async () => {
    setBusy('png-all');
    try {
      for (let i = 0; i < payslips.length; i++) await exportPng(i);
    } catch (e) {
      Alert.alert('تعذّر تصدير الصور', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const exportExcel = async () => {
    setBusy('xlsx');
    try {
      await shareWorkbook(
        `شيكات_القبض_${monthLabel(month, year)}.xlsx`,
        writePayslipsWorkbookBase64(buildPayslips(result, report?.fileName ?? '')),
      );
    } catch (e) {
      Alert.alert('تعذّر التصدير', (e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{flex: 1, minHeight: 0, overflow: 'hidden'}}>
      <ActionBar>
        <Btn small style={{flex: 1, minWidth: 0}} label="تصدير الصور PNG" onPress={exportAll} loading={busy === 'png-all'} disabled={!!busy} />
        <Btn small style={{flex: 1, minWidth: 0}} label="تصدير Excel" variant="navy" onPress={exportExcel} loading={busy === 'xlsx'} disabled={!!busy} />
      </ActionBar>
      <ScrollView
        style={{flex: 1, minHeight: 0}}
        contentContainerStyle={{paddingHorizontal: 12, paddingTop: 10, paddingBottom: 28, alignItems: 'center', flexGrow: 1}}
        showsVerticalScrollIndicator
        persistentScrollbar
        nestedScrollEnabled>
        <View style={{width: cardWidth + 24}}>
          <Card style={{marginBottom: 10}}>
            <SectionTitle title="شيكات القبض" badge="٣" />
            <Text style={{color: colors.muted, fontSize: font.small, marginBottom: 8}}>
              كشف كل موظف يتضمن الاستحقاقات والاستقطاعات وصافي الراتب.
            </Text>
            <Row label="عدد الشيكات" value={fmt(payslips.length)} />
            <Row label="إجمالي الصافي" value={fmt(result.totals.net)} strong valueColor={result.totals.net < 0 ? '#C62828' : undefined} />
          </Card>
        </View>
        {payslips.map((slip, i) => (
          <View key={`${slip.employee}-${i}`} style={{width: cardWidth, alignItems: 'center', marginBottom: 18}}>
            <View style={{width: cardWidth, height: payslipHeight(slip, scale) + 16 * scale, alignItems: 'center', overflow: 'visible'}}>
              <View
                ref={node => { exportRefs.current[i] = node; }}
                collapsable={false}
                onLayout={event => { exportSizes.current[i] = event.nativeEvent.layout; }}
                style={{width: PAYSLIP_WIDTH * scale}}>
                <PayslipCard slip={slip} month={month} year={year} scale={scale} />
              </View>
            </View>
            <View style={{alignSelf: 'stretch', marginTop: 8}}>
              <Btn
                small
                variant="ghost"
                label="تصدير صورة هذا الشيك"
                disabled={!!busy}
                onPress={async () => {
                  setBusy(`png-${i}`);
                  try {
                    await exportPng(i);
                  } catch (e) {
                    Alert.alert('تعذّر تصدير الصورة', (e as Error).message);
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
};
