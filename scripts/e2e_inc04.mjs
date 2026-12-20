import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const envText = await readFile(join(root, '.env'), 'utf8');
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => line && !line.trim().startsWith('#') && line.includes('=')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
const base = process.env.BASE_URL ?? `http://localhost:${env.APP_PORT || 3000}`;
const api = `${base}/api/v1`;
const call = async (path, method = 'GET', body, token) => {
  const response = await fetch(api + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = response.status === 204 ? undefined : await response.json();
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${JSON.stringify(data)}`);
  return data;
};
const admin = await call('/auth/login', 'POST', { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
const visitorEmail = `ui-inc04-${randomBytes(5).toString('hex')}@example.test`;
const visitorPassword = `${randomBytes(15).toString('base64url')}Aa1!`;
await call('/auth/register', 'POST', { email: visitorEmail, displayName: 'UI QR Visitor', password: visitorPassword });
const visitor = await call('/auth/login', 'POST', { email: visitorEmail, password: visitorPassword });
const stamp = randomBytes(4).toString('hex');
const visit = await call('/admin/visits', 'POST', { title: `UI check-in ${stamp}`, description: 'Verifica visuale QR', durationMinutes: 45, availableFrom: '2026-01-01T00:00:00Z', availableUntil: '2029-01-01T00:00:00Z' }, admin.accessToken);
const startsAt = new Date(Date.now() + 15 * 60_000); startsAt.setSeconds(0, 0);
const slot = await call('/admin/slots', 'POST', { visitTypeId: visit.id, startsAt: startsAt.toISOString(), capacity: 4 }, admin.accessToken);
await call(`/admin/visits/${visit.id}`, 'PATCH', { status: 'PUBLISHED' }, admin.accessToken);
const booking = await call('/me/bookings', 'POST', { slotId: slot.id, participants: 2 }, visitor.accessToken);
const qr = await call(`/me/bookings/${booking.id}/qr`, 'GET', undefined, visitor.accessToken);
const evidence = process.env.EVIDENCE_DIR ?? join(root, 'docs/evidence/screenshots'); await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ headless: true, args: process.env.CHROME_TLS_SPKI ? [
  `--ignore-certificate-errors-spki-list=${process.env.CHROME_TLS_SPKI}`,
] : [], executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const errors = [];
try {
  const visitorPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); visitorPage.on('pageerror', (error) => errors.push(error.message));
  await visitorPage.goto(`${base}/auth`); await visitorPage.getByLabel('Email').fill(visitorEmail); await visitorPage.getByLabel('Password').fill(visitorPassword); await visitorPage.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await visitorPage.getByRole('link', { name: 'Le mie prenotazioni' }).waitFor(); await visitorPage.goto(`${base}/account/bookings`);
  await visitorPage.getByRole('button', { name: 'Dettagli' }).first().click(); await visitorPage.getByRole('heading', { name: 'Biglietto QR' }).waitFor();
  await visitorPage.screenshot({ path: join(evidence, 'UC-07_qr-visitor.png'), fullPage: true, mask: [visitorPage.locator('.booking-detail svg')] });
  const operatorPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); operatorPage.on('pageerror', (error) => errors.push(error.message));
  await operatorPage.goto(`${base}/auth`); await operatorPage.getByLabel('Email').fill(env.OPERATOR_EMAIL || env.ADMIN_EMAIL); await operatorPage.getByLabel('Password').fill(env.OPERATOR_PASSWORD || env.ADMIN_PASSWORD); await operatorPage.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await operatorPage.getByRole('link', { name: /Check-in ingressi/ }).waitFor();
  await operatorPage.goto(`${base}/admin/check-in`); await operatorPage.getByLabel('Contenuto del QR').fill(qr.qrPayload); await operatorPage.getByRole('button', { name: 'Verifica codice' }).click();
  await operatorPage.getByText('PRENOTAZIONE VERIFICATA').waitFor();
  await operatorPage.screenshot({ path: join(evidence, 'UC-05_qr-resolution.png'), fullPage: true, mask: [operatorPage.getByLabel('Contenuto del QR')] });
  await operatorPage.getByRole('button', { name: 'Conferma ingresso gruppo' }).click();
  await operatorPage.getByText('Ingresso registrato.').waitFor({ timeout: 10000 }).catch(async () => { throw new Error(`Esito UI check-in: ${await operatorPage.locator('main').innerText()}`); });
  await operatorPage.getByRole('combobox', { name: /^Fascia/ }).selectOption(slot.id);
  await operatorPage.getByRole('combobox', { name: /^Stato/ }).selectOption('CHECKED_IN');
  await operatorPage.getByRole('button', { name: 'Cerca', exact: true }).click();
  await operatorPage.locator('.manual-result').filter({ hasText: booking.referenceCode }).waitFor();
  await operatorPage.screenshot({ path: join(evidence, 'UC-05_checkin-confirmed.png'), fullPage: true });
  await call(`/admin/visits/${visit.id}`, 'PATCH', { status: 'ARCHIVED' }, admin.accessToken);
  if (errors.length) throw new Error(`Errori JavaScript browser: ${errors.join('; ')}`);
  console.log('OK: UI visitatore mostra QR; operatore risolve e conferma; screenshot salvati.');
} finally { await browser.close(); }
