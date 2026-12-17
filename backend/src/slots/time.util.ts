const ROME = 'Europe/Rome';
export function museumDateForInstant(value: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ROME, year: 'numeric', month: '2-digit', day: '2-digit' }).format(value);
}
export function isValidCalendarDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function localMidnightUtc(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  let guess = Date.UTC(year, month - 1, day);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: ROME, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  for (let i = 0; i < 3; i++) {
    const values = Object.fromEntries(parts.formatToParts(new Date(guess)).map((part) => [part.type, Number(part.value)]));
    const represented = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
    guess += Date.UTC(year, month - 1, day) - represented;
  }
  return new Date(guess);
}
export function museumDayRange(date: string) {
  const next = new Date(`${date}T00:00:00.000Z`); next.setUTCDate(next.getUTCDate() + 1);
  const nextDate = next.toISOString().slice(0, 10);
  return { start: localMidnightUtc(date), end: localMidnightUtc(nextDate) };
}
export function dateRange(from: string, to: string) {
  const start = museumDayRange(from).start;
  const end = museumDayRange(to).end;
  if (start >= end) return null;
  return { start, end };
}
