import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as XLSX from 'xlsx-js-style';
import {parseHrRows} from '../domain/hr';
import {parseAccountRows, pickAccountSheetRows} from '../domain/accounts';
import {computeMonth} from '../domain/engine';
import type {AccountDirectory, ColumnRule, HrReport, MonthResult} from '../domain/types';
import {ACCOUNTS_FILE, REPORTS_DIR, pickExcel, readJson, writeJson} from '../services/files';

interface RawReport {
  fileName: string;
  sheetName: string;
  rows: unknown[][];
  importedAt: string;
}

interface AppState {
  accounts: AccountDirectory | null;
  report: HrReport | null;
  rawReport: RawReport | null;
  result: MonthResult | null;
  month: number;
  year: number;
  columnRules: Record<string, ColumnRule>;
  loading: boolean;
  busy: string | null;
  savedMonths: string[];
  importHr: () => Promise<string | null>;
  importAccounts: (replace?: boolean) => Promise<string | null>;
  setMonthYear: (month: number, year: number) => Promise<void>;
  setColumnRule: (header: string, rule: ColumnRule) => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);
const SETTINGS_KEY = 'payroll27.settings.v1';
const ruleKey = 'payroll27.columnRules.v1';

const bookRows = (base64: string) => {
  const wb = XLSX.read(base64, {type: 'base64'});
  return wb;
};

export const AppStateProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [accounts, setAccounts] = useState<AccountDirectory | null>(null);
  const [rawReport, setRawReport] = useState<RawReport | null>(null);
  const [columnRules, setColumnRules] = useState<Record<string, ColumnRule>>({});
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState<string | null>(null);
  const [savedMonths, setSavedMonths] = useState<string[]>([]);

  const monthKey = `${year}-${month < 10 ? '0' + month : month}`;

  const loadRaw = useCallback(async (key: string) => {
    const raw = await readJson<RawReport>(`${REPORTS_DIR}/${key}.json`);
    setRawReport(raw);
    return raw;
  }, []);

  useEffect(() => {
    (async () => {
      const [acc, settings, rules] = await Promise.all([
        readJson<AccountDirectory>(ACCOUNTS_FILE),
        AsyncStorage.getItem(SETTINGS_KEY),
        AsyncStorage.getItem(ruleKey),
      ]);
      if (acc) setAccounts(acc);
      if (rules) setColumnRules(JSON.parse(rules));
      let m = month;
      let y = year;
      if (settings) {
        const s = JSON.parse(settings);
        m = s.month ?? m;
        y = s.year ?? y;
        setMonth(m);
        setYear(y);
      }
      await loadRaw(`${y}-${m < 10 ? '0' + m : m}`);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const report = useMemo(
    () => (rawReport ? parseHrRows(rawReport.rows, rawReport.fileName, rawReport.sheetName, columnRules) : null),
    [rawReport, columnRules],
  );
  const result = useMemo(
    () => (report ? computeMonth({report, accounts, month, year}) : null),
    [report, accounts, month, year],
  );

  const importHr = useCallback(async () => {
    setBusy('جارٍ قراءة تقرير HR...');
    try {
      const file = await pickExcel();
      if (!file) return null;
      const wb = bookRows(file.base64);
      const sheetName = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {header: 1, defval: null}) as unknown[][];
      const raw: RawReport = {fileName: file.name, sheetName, rows, importedAt: new Date().toISOString()};
      const parsed = parseHrRows(rows, file.name, sheetName, columnRules);
      if (!parsed.employees.length) throw new Error('لم يُعثر على موظفين في التقرير. تأكد أنه تقرير HR الشهري.');
      setBusy('جارٍ حفظ التقرير...');
      await writeJson(`${REPORTS_DIR}/${monthKey}.json`, raw);
      setRawReport(raw);
      setSavedMonths(prev => [...new Set([...prev, monthKey])]);
      return `تم استيراد ${parsed.employees.length} موظف من «${file.name}».`;
    } catch (e) {
      return `تعذّر الاستيراد: ${(e as Error).message}`;
    } finally {
      setBusy(null);
    }
  }, [columnRules, monthKey]);

  const importAccounts = useCallback(async (replace = false) => {
    setBusy(replace ? 'جارٍ استبدال دليل الحسابات...' : 'جارٍ قراءة دليل الحسابات...');
    try {
      const file = await pickExcel();
      if (!file) return null;
      const wb = bookRows(file.base64);
      const sheet = pickAccountSheetRows(wb.SheetNames.map(name => ({name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], {header: 1, defval: null}) as unknown[][]})));
      const dir = parseAccountRows(sheet.rows, file.name, sheet.name);
      await writeJson(ACCOUNTS_FILE, dir);
      setAccounts(dir);
      return `تم ${replace ? 'استبدال' : 'استيراد'} دليل الحسابات (${dir.rowCount} حساب، ${Object.keys(dir.employees).length} موظف، ${Object.keys(dir.loans).length} قرض).`;
    } catch (e) {
      return `تعذّر استيراد الحسابات: ${(e as Error).message}`;
    } finally {
      setBusy(null);
    }
  }, []);

  const setMonthYear = useCallback(async (m: number, y: number) => {
    setBusy('جارٍ تحميل الشهر...');
    try {
      setMonth(m);
      setYear(y);
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({month: m, year: y}));
      const key = `${y}-${m < 10 ? '0' + m : m}`;
      await loadRaw(key);
    } finally {
      setBusy(null);
    }
  }, [loadRaw]);

  const setColumnRule = useCallback(async (header: string, rule: ColumnRule) => {
    const next = {...columnRules, [header]: rule};
    setColumnRules(next);
    await AsyncStorage.setItem(ruleKey, JSON.stringify(next));
  }, [columnRules]);

  const value: AppState = {
    accounts, report, rawReport, result, month, year, columnRules,
    loading: busy !== null, busy, savedMonths, importHr, importAccounts, setMonthYear, setColumnRule,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useApp = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp outside provider');
  return ctx;
};
