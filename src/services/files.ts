import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import {pick, keepLocalCopy, types, errorCodes, isErrorWithCode} from '@react-native-documents/picker';

export const APP_DIR = `${RNFS.DocumentDirectoryPath}`;
export const ACCOUNTS_FILE = `${APP_DIR}/accounts.json`;
export const REPORTS_DIR = `${APP_DIR}/reports`;
export const EXPORT_DIR = `${RNFS.CachesDirectoryPath}/exports`;

const ensureDirs = async () => {
  for (const dir of [APP_DIR, REPORTS_DIR, EXPORT_DIR]) {
    if (!(await RNFS.exists(dir))) await RNFS.mkdir(dir);
  }
};

export const pickExcel = async (): Promise<{base64: string; name: string} | null> => {
  try {
    const [file] = await pick({
      type: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        types.xlsx,
        types.xls,
      ],
      mode: 'import',
    });
    const [copy] = await keepLocalCopy({files: [{uri: file.uri, fileName: file.name ?? 'input.xlsx'}], destination: 'cachesDirectory'});
    if (copy.status !== 'success') throw new Error('تعذّر نسخ الملف المختار.');
    const base64 = await RNFS.readFile(copy.localUri, 'base64');
    return {base64, name: file.name ?? 'input.xlsx'};
  } catch (err) {
    if (isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED) return null;
    throw err;
  }
};

export const readJson = async <T>(path: string): Promise<T | null> => {
  try {
    if (!(await RNFS.exists(path))) return null;
    return JSON.parse(await RNFS.readFile(path, 'utf8')) as T;
  } catch {
    return null;
  }
};

export const writeJson = async (path: string, data: unknown) => {
  await ensureDirs();
  await RNFS.writeFile(path, JSON.stringify(data), 'utf8');
};

const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '_');

const uniquePath = async (dir: string, name: string) => {
  await ensureDirs();
  const dot = name.lastIndexOf('.');
  const base = safeName(dot > 0 ? name.slice(0, dot) : name);
  const ext = dot > 0 ? name.slice(dot) : '';
  let candidate = `${dir}/${base}${ext}`;
  let i = 1;
  while (await RNFS.exists(candidate)) candidate = `${dir}/${base}-${i++}${ext}`;
  return candidate;
};

export const shareWorkbook = async (name: string, base64: string) => {
  const path = await uniquePath(EXPORT_DIR, name);
  await RNFS.writeFile(path, base64, 'base64');
  await Share.open({url: `file://${path}`, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename: name, failOnCancel: false});
};

export const sharePng = async (name: string, base64: string) => {
  const path = await uniquePath(EXPORT_DIR, name);
  await RNFS.writeFile(path, base64, 'base64');
  await Share.open({url: `file://${path}`, type: 'image/png', filename: name, failOnCancel: false});
};
