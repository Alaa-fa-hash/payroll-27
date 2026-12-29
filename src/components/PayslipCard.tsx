import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import type {Payslip} from '../domain/types';
import {fmt, monthLabel} from '../domain/format';

const CHARCOAL = '#2F3133';
const CREAM = '#FAF7F2';
const CREAM_EDGE = '#D8CFC2';
const NAVY = '#263746';
const MONTH_FILL = '#F4EFEA';
const BLUE_HEAD = '#6B9AC4';
const PINK_HEAD = '#D48194';
const BLUE_CELL = '#EAF2FA';
const PINK_CELL = '#F9E8EC';
const TOTAL_FILL = '#ECEFF2';
const NET_GREEN = '#E6F2EC';
const BODY_FONT = 'IBMPlexSansArabic';
const TITLE_FONT = 'Cairo-Bold';

export const PAYSLIP_WIDTH = 360;
export const PAYSLIP_EXPORT_SCALE = 3;
const OUTER_PADDING = 12;
const ROW_HEIGHT = 72;
const ROW_GAP = 6;

export const payslipHeight = (slip: Payslip, scale = 1) => {
  const rows = Math.max(slip.entitlements.length, slip.deductions.length, 1);
  // Includes the charcoal frame and generous room for a two-line employee name.
  return Math.ceil((486 + rows * (ROW_HEIGHT + ROW_GAP)) * scale);
};

interface Props {
  slip: Payslip;
  month: number;
  year: number;
  scale?: number;
}

export const PayslipCard: React.FC<Props> = ({slip, month, year, scale = 1}) => {
  const px = (n: number) => Math.round(n * scale);
  const rowCount = Math.max(slip.entitlements.length, slip.deductions.length, 1);
  const rowIndexes = Array.from({length: rowCount}, (_, i) => i);

  const amount = (value: number, size = 13.5) => (
    <Text
      adjustsFontSizeToFit
      minimumFontScale={0.68}
      numberOfLines={1}
      style={[s.amount, {fontSize: px(size), lineHeight: px(size + 4)}]}>
      {fmt(value)} ل.س
    </Text>
  );

  const itemColumn = (
    title: string,
    items: Payslip['entitlements'],
    kind: 'blue' | 'pink',
  ) => {
    const tint = kind === 'blue' ? BLUE_CELL : PINK_CELL;
    const head = kind === 'blue' ? BLUE_HEAD : PINK_HEAD;
    return (
      <View style={s.column}>
        <View style={[s.sectionHead, {height: px(34), backgroundColor: head, borderRadius: px(12)}]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            style={[s.sectionTitle, {fontSize: px(15)}]}>
            {title}
          </Text>
        </View>
        <View style={{height: px(8)}} />
        {rowIndexes.map(i => {
          const item = items[i];
          return (
            <View
              key={`${kind}-${item?.label ?? 'blank'}-${i}`}
              style={[
                s.itemCell,
                {
                  height: px(ROW_HEIGHT),
                  marginBottom: i === rowCount - 1 ? 0 : px(ROW_GAP),
                  backgroundColor: tint,
                  borderRadius: px(12),
                  paddingHorizontal: px(8),
                  paddingVertical: px(6),
                },
              ]}>
              {item ? (
                <>
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.68}
                    numberOfLines={2}
                    style={[s.itemLabel, {fontSize: px(13.5), lineHeight: px(17)}]}>
                    {item.label}
                  </Text>
                  {amount(item.amount, 13)}
                </>
              ) : null}
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <View
      collapsable={false}
      style={[
        s.frame,
        {
          width: px(PAYSLIP_WIDTH),
          padding: px(OUTER_PADDING),
          borderRadius: px(34),
        },
      ]}>
      <View
        style={[
          s.paper,
          {
            width: px(PAYSLIP_WIDTH - OUTER_PADDING * 2),
            paddingHorizontal: px(18),
            paddingTop: px(18),
            paddingBottom: px(18),
            borderRadius: px(28),
          },
        ]}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[s.title, {fontSize: px(22), lineHeight: px(29), marginBottom: px(12)}]}>
          راتب موظف
        </Text>

        <View style={[s.monthBadge, {borderRadius: px(14), paddingVertical: px(7), paddingHorizontal: px(12), marginBottom: px(14)}]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
            style={[s.monthText, {fontSize: px(16), lineHeight: px(22)}]}>
            {monthLabel(month, year)}
          </Text>
        </View>

        <View style={{marginBottom: px(16)}}>
          <Text style={[s.employeeLabel, {fontSize: px(13), lineHeight: px(18), marginBottom: px(4)}]}>
            اسم الموظف
          </Text>
          <Text
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            numberOfLines={2}
            style={[s.employeeName, {fontSize: px(18), lineHeight: px(23)}]}>
            {slip.employee}
          </Text>
        </View>

        <View style={[s.group, {borderRadius: px(20), borderWidth: px(1), padding: px(10), marginBottom: px(14)}]}>
          <View style={s.columns}>
            {itemColumn('الاستحقاقات', slip.entitlements, 'blue')}
            {itemColumn('الاستقطاعات', slip.deductions, 'pink')}
          </View>
        </View>

        <View style={[s.totalsGroup, {borderRadius: px(16), borderWidth: px(1), padding: px(8), marginBottom: px(14)}]}>
          <View style={s.columns}>
            <View style={[s.totalCell, {minHeight: px(76), borderRadius: px(12), paddingVertical: px(8), paddingHorizontal: px(5)}]}>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.76}
                numberOfLines={2}
                style={[s.totalLabel, {fontSize: px(12.5), lineHeight: px(16), marginBottom: px(4)}]}>
                إجمالي الاستحقاقات
              </Text>
              {amount(slip.totalEntitlements, 13.5)}
            </View>
            <View style={[s.totalCell, {minHeight: px(76), borderRadius: px(12), paddingVertical: px(8), paddingHorizontal: px(5)}]}>
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.76}
                numberOfLines={2}
                style={[s.totalLabel, {fontSize: px(12.5), lineHeight: px(16), marginBottom: px(4)}]}>
                إجمالي الاستقطاعات
              </Text>
              {amount(slip.totalDeductions, 13.5)}
            </View>
          </View>
        </View>

        <View style={[s.net, {minHeight: px(66), borderRadius: px(16), paddingVertical: px(12), paddingHorizontal: px(12)}]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.76}
            style={[s.netLabel, {fontSize: px(15), lineHeight: px(21)}]}>
            صافي الراتب المصروف
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.65}
            style={[s.netValue, {fontSize: px(21), lineHeight: px(27)}]}>
            {fmt(slip.net)} ل.س
          </Text>
        </View>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  frame: {
    alignSelf: 'center',
    backgroundColor: CHARCOAL,
    alignItems: 'center',
    overflow: 'hidden',
  },
  paper: {
    backgroundColor: CREAM,
    borderColor: CREAM_EDGE,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#101719',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  title: {
    color: NAVY,
    fontFamily: TITLE_FONT,
    textAlign: 'center',
  },
  monthBadge: {
    backgroundColor: MONTH_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthText: {
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
    textAlign: 'center',
  },
  employeeLabel: {
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '400',
  },
  employeeName: {
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
  },
  group: {
    borderColor: CREAM_EDGE,
  },
  columns: {
    flexDirection: 'row',
    direction: 'rtl',
    gap: 8,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
  sectionHead: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontFamily: BODY_FONT,
    fontWeight: '700',
    textAlign: 'center',
  },
  itemCell: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  itemLabel: {
    flexShrink: 1,
    width: '100%',
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '400',
    textAlign: 'center',
  },
  amount: {
    flexShrink: 1,
    width: '100%',
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  totalsGroup: {
    borderColor: CREAM_EDGE,
  },
  totalCell: {
    flex: 1,
    minWidth: 0,
    backgroundColor: TOTAL_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalLabel: {
    width: '100%',
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
    textAlign: 'center',
  },
  net: {
    flexDirection: 'row',
    direction: 'rtl',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: NET_GREEN,
  },
  netLabel: {
    flex: 1,
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
    textAlign: 'right',
  },
  netValue: {
    flex: 1,
    color: NAVY,
    fontFamily: BODY_FONT,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'left',
  },
});
