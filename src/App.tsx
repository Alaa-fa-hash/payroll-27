import React, {useState} from 'react';
import {ActivityIndicator, Modal, Pressable, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {AppStateProvider, useApp} from './state/AppState';
import {HomeScreen} from './screens/HomeScreen';
import {VoucherScreen} from './screens/VoucherScreen';
import {PayslipsScreen} from './screens/PayslipsScreen';
import {EntitlementsScreen, DeductionsScreen} from './screens/ReportsScreens';
import {MONTHS, monthLabel} from './domain/format';
import {colors, font} from './theme';

type TabKey = 'home' | 'payroll' | 'loans' | 'payslips' | 'remaining' | 'entitlements' | 'deductions';

const TABS: {key: TabKey; label: string}[] = [
  {key: 'home', label: 'الرئيسية'},
  {key: 'payroll', label: 'سند الرواتب'},
  {key: 'loans', label: 'سند خصم القروض'},
  {key: 'payslips', label: 'شيكات القبض'},
  {key: 'remaining', label: 'باقي المستحقات'},
  {key: 'entitlements', label: 'صافي راتب الموظفين'},
  {key: 'deductions', label: 'تقرير الحسومات'},
];

const MonthPicker: React.FC<{visible: boolean; onClose: () => void}> = ({visible, onClose}) => {
  const {month, year, setMonthYear} = useApp();
  const [y, setY] = useState(year);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.picker} onPress={() => undefined}>
          <Text style={styles.pickerTitle}>اختر الشهر والسنة</Text>
          <View style={styles.yearRow}>
            <TouchableOpacity onPress={() => setY(y + 1)} style={styles.yearBtn}><Text style={styles.yearBtnText}>+</Text></TouchableOpacity>
            <Text style={styles.year}>{y}</Text>
            <TouchableOpacity onPress={() => setY(y - 1)} style={styles.yearBtn}><Text style={styles.yearBtnText}>−</Text></TouchableOpacity>
          </View>
          <View style={styles.monthGrid}>
            {MONTHS.map((m, i) => {
              const active = i + 1 === month && y === year;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.monthCell, active && {backgroundColor: colors.navy}]}
                  onPress={async () => {
                    await setMonthYear(i + 1, y);
                    onClose();
                  }}>
                  <Text style={[styles.monthText, active && {color: '#fff'}]}>{m}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const Shell: React.FC = () => {
  const insets = useSafeAreaInsets();
  const {month, year, busy, loading} = useApp();
  const [tab, setTab] = useState<TabKey>('home');
  const [picker, setPicker] = useState(false);
  const title = TABS.find(t => t.key === tab)?.label ?? 'رواتب ٢٧';
  return (
    <View style={[styles.root, {direction: 'rtl', paddingTop: insets.top}]}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.pageScroll}
        contentContainerStyle={styles.pageContent}
        showsVerticalScrollIndicator
        nestedScrollEnabled>
        <View style={styles.header}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={styles.headerTitle}>{title}</Text>
          <TouchableOpacity onPress={() => setPicker(true)} style={styles.monthChip}>
            <Text style={styles.monthChipText}>{monthLabel(month, year)} ▾</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.tabStripViewport}>
          <ScrollView style={styles.tabStrip} horizontal showsHorizontalScrollIndicator persistentScrollbar nestedScrollEnabled contentContainerStyle={styles.tabs}>
            {TABS.map(t => (
              <TouchableOpacity key={t.key} onPress={() => setTab(t.key)} style={[styles.tab, tab === t.key && styles.tabActive]}>
                <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
        <View style={styles.screenContent}>
          {tab === 'home' && <HomeScreen />}
          {tab === 'payroll' && <VoucherScreen kind="payroll" />}
          {tab === 'loans' && <VoucherScreen kind="loans" />}
          {tab === 'payslips' && <PayslipsScreen />}
          {tab === 'remaining' && <VoucherScreen kind="remaining" />}
          {tab === 'entitlements' && <EntitlementsScreen />}
          {tab === 'deductions' && <DeductionsScreen />}
        </View>
      </ScrollView>
      {loading ? (
        <View style={styles.busyOverlay} pointerEvents="auto">
          <View style={styles.busyBox}>
            <ActivityIndicator color={colors.gold} size="large" />
            <Text style={styles.busyText}>{busy ?? 'جارٍ العمل...'}</Text>
          </View>
        </View>
      ) : null}
      <MonthPicker visible={picker} onClose={() => setPicker(false)} />
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{flex: 1, backgroundColor: colors.background}}>
        <AppStateProvider>
          <Shell />
        </AppStateProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, minHeight: 0, backgroundColor: colors.background},
  pageScroll: {flex: 1},
  pageContent: {flexGrow: 1},
  header: {flexShrink: 0, backgroundColor: colors.sidebar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12},
  headerTitle: {flex: 1, minWidth: 0, color: '#fff', fontSize: font.h1, fontWeight: '800', marginLeft: 8},
  monthChip: {backgroundColor: colors.sidebarActive, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: '#2C5570'},
  monthChipText: {color: colors.headerText, fontSize: font.small, fontWeight: '700'},
  tabStripViewport: {flexShrink: 0, height: 52, backgroundColor: '#EFEADF'},
  tabStrip: {height: '100%'},
  tabs: {alignItems: 'center', paddingHorizontal: 8, gap: 6, paddingVertical: 8, backgroundColor: '#EFEADF'},
  tab: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#E3DCCB'},
  tabActive: {backgroundColor: colors.navy, borderColor: colors.navy},
  tabText: {color: colors.navy, fontSize: font.small, fontWeight: '700'},
  tabTextActive: {color: '#fff'},
  screenContent: {minHeight: 0, backgroundColor: '#fff'},
  backdrop: {flex: 1, backgroundColor: 'rgba(15,47,68,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20},
  picker: {backgroundColor: '#fff', borderRadius: 14, padding: 16, width: '100%', maxWidth: 420, direction: 'rtl'},
  pickerTitle: {fontSize: font.h2, fontWeight: '800', color: colors.navy, textAlign: 'center', marginBottom: 10},
  yearRow: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 18, marginBottom: 10},
  yearBtn: {width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center'},
  yearBtnText: {color: '#fff', fontSize: 20, fontWeight: '800'},
  year: {fontSize: 24, fontWeight: '800', color: colors.navy, minWidth: 80, textAlign: 'center'},
  monthGrid: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between'},
  monthCell: {width: '31%', paddingVertical: 10, borderRadius: 8, backgroundColor: '#F4F0E6', alignItems: 'center', marginBottom: 8},
  monthText: {color: colors.navy, fontWeight: '700', fontSize: font.small},
  busyOverlay: {position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center'},
  busyBox: {backgroundColor: colors.sidebar, paddingHorizontal: 22, paddingVertical: 16, borderRadius: 12, alignItems: 'center'},
  busyText: {color: '#fff', marginTop: 8, fontWeight: '700'},
});
