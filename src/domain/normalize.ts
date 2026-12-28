/** Normalizes Arabic/English text for header and name matching. */
export const norm = (value: unknown): string =>
  String(value ?? '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[\s\u00A0]+/g, ' ')
    .trim()
    .toLowerCase();

/** Key used to match names: removes all spaces as well, so "سميه محمود " == "سميه  محمود". */
export const nameKey = (value: unknown): string => norm(value).replace(/\s+/g, '');
