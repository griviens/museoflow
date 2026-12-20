const romeDateTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function museumDateTime(value: Date | string) {
  const parts = Object.fromEntries(romeDateTime.formatToParts(new Date(value)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function museumDay(value: Date | string) {
  return museumDateTime(value).slice(0, 10);
}

export function inclusiveEnd(value: string) {
  return museumDay(new Date(Date.parse(value) - 1));
}

export function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function romeLocalInputToIso(value: string) {
  const candidate = Date.parse(`${value}Z`);
  // Rome uses UTC+1 or UTC+2. Choose the first occurrence of a repeated hour.
  for (const offset of [2, 1]) {
    const instant = new Date(candidate - offset * 3_600_000);
    if (Number.isFinite(instant.getTime()) && museumDateTime(instant) === value) return instant.toISOString();
  }
  throw new Error('Data o ora non valida nel fuso Europa/Roma.');
}
