export function formatYuanFromCents(cents: number) {
  return (cents / 100).toFixed(2);
}

export function formatYuanWithUnit(cents: number) {
  return `${formatYuanFromCents(cents)} 元`;
}

export function parseYuanToCents(input: string) {
  const n = Number(input);
  if (!Number.isFinite(n)) return null;
  if (n < 0) return null;
  return Math.round(n * 100);
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function isoFromLocalDatetimeValue(value: string) {
  return new Date(value).toISOString();
}

export function localDatetimeValueFromIso(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

export function nowLocalDatetimeValue() {
  return localDatetimeValueFromIso(new Date().toISOString());
}

export function monthKeyNow() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

export function yearNow() {
  return new Date().getFullYear();
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function minutesToHoursText(minutes: number) {
  const h = minutes / 60;
  const rounded = Math.round(h * 10) / 10;
  return `${rounded} 小时`;
}

export function sumBy<T>(items: T[], mapper: (item: T) => number) {
  let total = 0;
  for (const it of items) total += mapper(it);
  return total;
}
