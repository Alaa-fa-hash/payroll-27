import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {Payslip} from '../domain/types';
import {fmt, monthLabel} from '../domain/format';

const NAVY = '#17365D';
const CREAM = '#FBF7EE';
const CREAM_EDGE = '#DED4C2';
const BLUE_HEAD = '#78A8D0';
const PINK_HEAD = '#DD8997';
const BLUE_CELL = '#E2EDF7';
const PINK_CELL = '#F8E5E9';
const TOTAL_GREY = '#E8E8E6';
const NET_GREEN = '#E8F5E9';
export const PAYSLIP_WIDTH = 360;
export const payslipHeight = (slip: Payslip, scale = 1) => {
  const rows = Math.max(slip.entitlements.length, slip.deductions.length, 1);
  return Math.ceil((620 + rows * 144) * scale);
};

interface Props {
  slip: Payslip;
  index: number;
  month: number;
  year: number;
  scale?: number;
}

export const PayslipCard: React.FC<Props> = ({slip, index, month, year, scale = 1}) => {
  const px = (n: number) => Math.round(n * scale);
  const amountText = (amount: number) => (
    <Text style={[s.amount, {fontSize: px(22)}]}>{fmt(amount)} ل.س</Text>
  );
  const section = (title: string, items: Payslip['entitlements'], kind: 'blue' | 'pink') => (
    <View style={{marginBottom: px(16)}}>
      <View style={[s.sectionHead, {backgroundColor: kind === 'blue' ? BLUE_HEAD : PINK_HEAD, borderRadius: px(16), paddingVertical: px(14), paddingHorizontal: px(20)}]}>
        <Text style={[s.sectionTitle, {fontSize: px(22)}]}>{title}</Text>
      </View>
      <View style={{height: px(8)}} />
      {items.length === 0 ? (
        <View style={[s.emptyRow, {paddingVertical: px(16)}]}><Text style={[s.emptyText, {fontSize: px(18)}]}>لا يوجد</Text></View>
      ) : items.map((item, i) => (
        <View key={`${item.label}-${i}`} style={[s.dataRow, {backgroundColor: kind === 'blue' ? BLUE_CELL : PINK_CELL, borderRadius: px(14), paddingVertical: px(15), paddingHorizontal: px(18), marginBottom: px(8)}]}>
          <Text style={[s.itemLabel, {fontSize: px(20)}]}>{item.label}</Text>
          {amountText(item.amount)}
        </View>
      ))}
    </View>
  );

  return (
    <View style={[s.root, {width: px(PAYSLIP_WIDTH), padding: px(26), borderRadius: px(30), borderWidth: px(2)}]}>
      <View style={[s.header, {paddingBottom: px(18), marginBottom: px(12)}]}>
        <Text style={[s.title, {fontSize: px(30)}]}>شيك قبض / كشف راتب موظف</Text>
        <View style={[s.numberBadge, {borderRadius: px(18), paddingHorizontal: px(16), paddingVertical: px(6)}]}>
          <Text style={[s.number, {fontSize: px(20)}]}>{fmt(index)}</Text>
        </View>
      </View>
      <View style={[s.subtitle, {paddingVertical: px(14), marginBottom: px(16)}]}>
        <Text style={[s.subtitleText, {fontSize: px(22)}]}>كشف تفصيلي شهر {monthLabel(month, year)}</Text>
      </View>
      <View style={[s.employee, {paddingHorizontal: px(8), paddingBottom: px(18), marginBottom: px(18)}]}>
        <Text style={[s.employeeLabel, {fontSize: px(17), marginBottom: px(5)}]}>اسم الموظف</Text>
        <Text style={[s.employeeName, {fontSize: px(28)}]}>{slip.employee}</Text>
      </View>

      {section('الاستحقاقات', slip.entitlements, 'blue')}
      {section('الاستقطاعات', slip.deductions, 'pink')}

      <View style={[s.totals, {borderRadius: px(18), padding: px(16), marginBottom: px(14)}]}>
        <View style={[s.totalCell, {marginLeft: px(8)}]}>
          <Text style={[s.totalLabel, {fontSize: px(17), marginBottom: px(7)}]}>إجمالي الاستحقاقات</Text>
          {amountText(slip.totalEntitlements)}
        </View>
        <View style={s.totalCell}>
          <Text style={[s.totalLabel, {fontSize: px(17), marginBottom: px(7)}]}>إجمالي الاستقطاعات</Text>
          {amountText(slip.totalDeductions)}
        </View>
      </View>

      <View style={[s.net, {borderRadius: px(18), paddingVertical: px(20), paddingHorizontal: px(18)}]}>
        <Text style={[s.netLabel, {fontSize: px(22)}]}>صافي الراتب</Text>
        <Text style={[s.netValue, {fontSize: px(26)}]}>{fmt(slip.net)} ل.س</Text>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: {
    backgroundColor: CREAM,
    borderColor: CREAM_EDGE,
    overflow: 'hidden',
    shadowColor: '#24344A',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },
  header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  title: {color: NAVY, fontWeight: '800', flexShrink: 1},
  numberBadge: {backgroundColor: '#F0EBDD', marginLeft: 12},
  number: {color: NAVY, fontWeight: '800'},
  subtitle: {alignItems: 'center', backgroundColor: '#F2EEE5', borderRadius: 14},
  subtitleText: {color: NAVY, fontWeight: '700', textAlign: 'center'},
  employee: {borderBottomWidth: 1, borderBottomColor: CREAM_EDGE},
  employeeLabel: {color: NAVY},
  employeeName: {color: NAVY, fontWeight: '800'},
  sectionHead: {alignItems: 'center'},
  sectionTitle: {color: '#F8F0DD', fontWeight: '800'},
  dataRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 58},
  itemLabel: {color: NAVY, fontWeight: '600', flex: 1, textAlign: 'right', marginLeft: 14},
  amount: {color: NAVY, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'left'},
  emptyRow: {alignItems: 'center'},
  emptyText: {color: NAVY},
  totals: {flexDirection: 'row', backgroundColor: TOTAL_GREY},
  totalCell: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  totalLabel: {color: NAVY, fontWeight: '800', textAlign: 'center'},
  net: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: NET_GREEN},
  netLabel: {color: NAVY, fontWeight: '800'},
  netValue: {color: NAVY, fontWeight: '900'},
});
