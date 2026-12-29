import React from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {colors, font, radius, spacing} from '../theme';

export const Card: React.FC<{children: React.ReactNode; style?: ViewStyle; accent?: string}> = ({children, style, accent}) => (
  <View style={[styles.card, accent ? {borderRightWidth: 5, borderRightColor: accent} : null, style]}>{children}</View>
);

export const Btn: React.FC<{label: string; onPress?: () => void; variant?: 'gold' | 'navy' | 'ghost' | 'danger'; disabled?: boolean; loading?: boolean; small?: boolean; style?: ViewStyle}> = ({label, onPress, variant = 'gold', disabled, loading, small, style}) => (
  <Pressable
    onPress={disabled || loading ? undefined : onPress}
    style={({pressed}) => [
      styles.btn,
      small && {paddingVertical: 8, paddingHorizontal: 12},
      style,
      variant === 'gold' && {backgroundColor: colors.gold},
      variant === 'navy' && {backgroundColor: colors.navy},
      variant === 'ghost' && {backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.gold},
      variant === 'danger' && {backgroundColor: colors.warning},
      (disabled || loading) && {opacity: 0.5},
      pressed && {opacity: 0.8},
    ]}>
    {loading ? <ActivityIndicator color="#fff" /> : (
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[styles.btnText, variant === 'ghost' && {color: colors.goldDark}]}>{label}</Text>
    )}
  </Pressable>
);

export const SectionTitle: React.FC<{title: string; badge?: string}> = ({title, badge}) => (
  <View style={styles.sectionTitle}>
    {badge ? <View style={styles.badge}><Text style={styles.badgeText}>{badge}</Text></View> : null}
    <Text style={styles.sectionText}>{title}</Text>
  </View>
);

export const ActionBar: React.FC<{children: React.ReactNode}> = ({children}) => (
  <View style={styles.actionBar}>
    <View style={styles.actionBarInner}>{children}</View>
  </View>
);

export const Note: React.FC<{children: React.ReactNode; tone?: 'warn' | 'info'}> = ({children, tone = 'warn'}) => (
  <View style={[styles.note, tone === 'info' && {backgroundColor: colors.entBg, borderColor: colors.border}]}>
    <Text style={[styles.noteText, tone === 'info' && {color: colors.navy}]}>{children}</Text>
  </View>
);

export const Row: React.FC<{label: string; value: string; strong?: boolean; valueColor?: string}> = ({label, value, strong, valueColor}) => (
  <View style={styles.kv}>
    <Text style={[styles.kvValue, valueColor ? {color: valueColor} : null]}>{value}</Text>
    <Text style={[styles.kvLabel, strong && {fontWeight: '700', color: colors.navy}]}>{label}</Text>
  </View>
);

export const EmptyState: React.FC<{text: string; children?: React.ReactNode}> = ({text, children}) => (
  <Card style={{alignItems: 'center', paddingVertical: spacing.xl}}>
    <Text style={{fontSize: 42, marginBottom: spacing.sm}}>📄</Text>
    <Text style={{color: colors.muted, fontSize: font.body, textAlign: 'center', marginBottom: spacing.md, lineHeight: 22}}>{text}</Text>
    {children}
  </Card>
);

export const Table: React.FC<{headers: string[]; rows: (string | number)[][]; moneyCols?: number[]; widths?: number[]; footer?: (string | number)[]}> = ({headers, rows, moneyCols = [], widths, footer}) => (
  <View style={styles.table}>
    <View style={[styles.thead]}>
      {headers.map((h, i) => (
        <Text key={h + i} style={[styles.th, widths ? {width: widths[i], flex: undefined} : null]}>{h}</Text>
      ))}
    </View>
    {rows.map((r, ri) => (
      <View key={ri} style={[styles.tr, ri % 2 === 1 && {backgroundColor: '#FAF8F3'}]}>
        {r.map((c, ci) => (
          <Text key={ci} style={[styles.td, moneyCols.includes(ci) && styles.tdMoney, ci === 0 && styles.tdFirst, widths ? {width: widths[ci], flex: undefined} : null]}>
            {typeof c === 'number' ? c.toLocaleString('en-US') : c}
          </Text>
        ))}
      </View>
    ))}
    {footer ? (
      <View style={[styles.tr, styles.tfoot]}>
        {footer.map((c, ci) => (
          <Text key={ci} style={[styles.td, styles.tdFoot, moneyCols.includes(ci) && styles.tdMoney]}>{typeof c === 'number' ? c.toLocaleString('en-US') : c}</Text>
        ))}
      </View>
    ) : null}
  </View>
);

export const HScrollTable: React.FC<{children: React.ReactNode}> = ({children}) => (
  <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{minWidth: '100%'}}>{children}</ScrollView>
);

export const styles = StyleSheet.create({
  card: {backgroundColor: colors.card, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: '#EDE7DA'},
  btn: {borderRadius: radius.sm, paddingVertical: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center'},
  btnText: {color: '#fff', fontWeight: '700', fontSize: font.body},
  actionBar: {flexShrink: 0, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: colors.border},
  actionBarInner: {flexDirection: 'row', direction: 'rtl', alignItems: 'center', justifyContent: 'flex-start', gap: 8, flexWrap: 'wrap'},
  sectionTitle: {flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm},
  badge: {backgroundColor: colors.navy, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 2, marginLeft: spacing.sm},
  badgeText: {color: '#fff', fontWeight: '700'},
  sectionText: {fontSize: font.h2, fontWeight: '700', color: colors.navy},
  note: {backgroundColor: '#FDF3F4', borderColor: '#F0C9CE', borderWidth: 1, borderRadius: radius.sm, padding: spacing.sm, marginBottom: spacing.md},
  noteText: {color: colors.warning, fontSize: font.small, lineHeight: 20},
  kv: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F0EBDF'},
  kvLabel: {color: colors.muted, fontSize: font.small},
  kvValue: {color: colors.navy, fontSize: font.small, fontWeight: '600'},
  table: {borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: '#fff'},
  thead: {flexDirection: 'row', backgroundColor: colors.header, paddingVertical: 10},
  th: {flex: 1, color: colors.headerText, fontWeight: '700', fontSize: font.small, textAlign: 'right', paddingHorizontal: 6},
  tr: {flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EEF2F4'},
  td: {flex: 1, fontSize: font.tiny, color: colors.navy, paddingHorizontal: 6, textAlign: 'right', lineHeight: 17},
  tdFirst: {fontWeight: '700'},
  tdMoney: {fontVariant: ['tabular-nums']},
  tdFoot: {fontWeight: '800', color: colors.navy},
  tfoot: {backgroundColor: colors.chip, borderBottomWidth: 0},
});
