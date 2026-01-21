export function getTzOffsetMinutes() {
  const raw = process.env.TZ_OFFSET_MINUTES;
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) ? n : 0;
}

export function getMonthKeyFromIso(isoString, tzOffsetMinutes) {
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return null;
  const shifted = new Date(ms + tzOffsetMinutes * 60 * 1000);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth() + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

export function getYearFromIso(isoString, tzOffsetMinutes) {
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return null;
  const shifted = new Date(ms + tzOffsetMinutes * 60 * 1000);
  return shifted.getUTCFullYear();
}

export function diffMinutes(startIso, endIso) {
  const s = Date.parse(startIso);
  const e = Date.parse(endIso);
  if (!Number.isFinite(s) || !Number.isFinite(e)) return null;
  const mins = Math.round((e - s) / 60000);
  return mins >= 0 ? mins : null;
}
