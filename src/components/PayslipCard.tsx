import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {Payslip} from '../domain/types';
import {fmt, monthLabel} from '../domain/format';

const NAVY = '#1E3A5F';

export const PAYSLIP_WIDTH = 720;
export const payslipHeight = (slip: Payslip, scale = 1) => {
  const px = (n: number) => Math.round(n * scale);
  const rows = Math.max(slip.entitlements.length, slip.deductions.length);
  return px(22 * 2 + 30) + px(18 * 2 + 24) + px(18 * 2 + 19 + 26 + 12) + (px(14 * 2 + 20) + rows * px(84)) + px(22 * 2 + 20 + 24 + 4) + px(24 * 2 + 24) + 4;
};

interface Props {
  slip: Payslip;
  index: number;
  month: number;
  year: number;
  scale?: number;
}

export const PayslipCard: React.FC<Props> = ({slip, index, month, year, scale = 1}) => {
  const rows = Math.max(slip.entitlements.length, slip.deductions.length);
  const px = (n: number) => Math.round(n * scale);
  return (
    <View style={[s.root, {width: px(PAYSLIP_WIDTH), borderRadius: px(8)}]}>
      <View style={[s.header, {paddingVertical: px(22), paddingHorizontal: px(18)}]}>
        <Text style={[s.title, {fontSize: px(30)}]}>شيك قبض / كشف راتب موظف</Text>
        <Text style={[s.index, {fontSize: px(30)}]}>{index}</Text>
      </View>
      <View style={[s.subtitleBand, {paddingVertical: px(18)}]}>
        <Text style={[s.subtitle, {fontSize: px(24)}]}>كشف تفصيلي شهر {monthLabel(month, year)}</Text>
      </View>
      <View style={[s.identity, {paddingVertical: px(18), paddingHorizontal: px(22)}]}>
        <View style={{flex: 1}}>
          <Text style={[s.label, {fontSize: px(19)}]}>اسم الموظف</Text>
          <Text style={[s.name, {fontSize: px(26)}]}>{slip.employee}</Text>
        </View>
        <View style={{flex: 1, alignItems: 'flex-start'}}>
          <Text style={[s.label, {fontSize: px(19)}]}>رمز الموظف</Text>
          <Text style={[s.code, {fontSize: px(22)}]}>{slip.accountCode}</Text>
        </View>
      </View>

      <View style={s.columns}>
        <View style={[s.col, s.colEnt]}>
          <Text style={[s.colHead, {fontSize: px(20), color: NAVY}, s.headEnt]}>الاستحقاقات (الإضافات)</Text>
          {Array.from({length: rows}).map((_, i) => {
            const item = slip.entitlements[i];
            return (
              <View key={i} style={[s.line, {height: px(84)}]}>
                {item ? (
                  <>
                    <Text style={[s.lineLabel, {fontSize: px(19)}]}>{item.label}</Text>
                    <Text style={[s.lineValue, {fontSize: px(21)}]}>{fmt(item.amount)}</Text>
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
        <View style={[s.col, s.colDed]}>
          <Text style={[s.colHead, {fontSize: px(20), color: NAVY}, s.headDed]}>الاستقطاعات (الخصومات)</Text>
          {Array.from({length: rows}).map((_, i) => {
            const item = slip.deductions[i];
            return (
              <View key={i} style={[s.line, {height: px(84)}]}>
                {item ? (
                  <>
                    <Text style={[s.lineLabel, {fontSize: px(19)}]}>{item.label}</Text>
                    <Text style={[s.lineValue, {fontSize: px(21)}]}>{fmt(item.amount)}</Text>
                  </>
                ) : null}
              </View>
            );
          })}
        </View>
      </View>

      <View style={s.totals}>
        <View style={[s.totalCell, s.colEnt, {paddingVertical: px(22)}]}>
          <Text style={[s.totalLabel, {fontSize: px(20)}]}>إجمالي الاستحقاقات</Text>
          <Text style={[s.totalValue, {fontSize: px(24)}]}>{fmt(slip.totalEntitlements)}</Text>
        </View>
        <View style={[s.totalCell, s.colDed, {paddingVertical: px(22)}]}>
          <Text style={[s.totalLabel, {fontSize: px(20)}]}>إجمالي الاستقطاعات</Text>
          <Text style={[s.totalValue, {fontSize: px(24)}]}>{fmt(slip.totalDeductions)}</Text>
        </View>
      </View>

      <View style={[s.net, {paddingVertical: px(24), paddingHorizontal: px(22)}]}>
        <Text style={[s.netLabel, {fontSize: px(24)}]}>صافي الراتب المصروف</Text>
        <Text style={[s.netValue, {fontSize: px(24)}]}>{fmt(slip.net)} ل.س</Text>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  root: {backgroundColor: '#FFFFFF', overflow: 'hidden'},
  header: {backgroundColor: NAVY, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  title: {color: '#fff', fontWeight: '800', flexShrink: 1},
  index: {color: '#fff', fontWeight: '700', marginLeft: 12},
  subtitleBand: {backgroundColor: '#EFF2F6', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#DDE3EA'},
  subtitle: {color: '#1A1A1A', fontWeight: '700'},
  identity: {flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E4E8EE'},
  label: {color: '#6B7787', marginBottom: 6},
  name: {color: '#1A2B45', fontWeight: '800'},
  code: {color: '#1A2B45', fontWeight: '800'},
  columns: {flexDirection: 'row'},
  col: {flex: 1},
  colEnt: {backgroundColor: '#D6E6F5'},
  colDed: {backgroundColor: '#F7D9DF'},
  colHead: {textAlign: 'center', fontWeight: '800', paddingVertical: 14},
  headEnt: {backgroundColor: '#B9D3EE'},
  headDed: {backgroundColor: '#F3C3CC'},
  line: {justifyContent: 'center', alignItems: 'center'},
  lineLabel: {color: '#3B4655', marginBottom: 6},
  lineValue: {color: '#14213D', fontWeight: '800'},
  totals: {flexDirection: 'row'},
  totalCell: {flex: 1, alignItems: 'center'},
  totalLabel: {color: '#1E3A5F', fontWeight: '800', marginBottom: 4},
  totalValue: {color: '#14213D', fontWeight: '800'},
  net: {backgroundColor: '#E3EFE1', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  netLabel: {color: '#1E3A5F', fontWeight: '800'},
  netValue: {color: '#14213D', fontWeight: '800'},
});
