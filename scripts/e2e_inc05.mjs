import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

import { root, env, base, browserOptions, fixturePeriod } from './test-environment.mjs';
const api = `${base}/api/v1`;
const call = async (path, method = 'GET', body, token) => {
  const response = await fetch(api + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await response.json().catch(() => undefined);
  if (!response.ok) throw new Error(`${method} ${path}: HTTP ${response.status} ${JSON.stringify(data)}`);
  return data;
};
const dateInRome = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
function dateOffset(days) { const current = dateInRome(new Date()); const value = new Date(`${current}T12:00:00Z`); value.setUTCDate(value.getUTCDate() + days); return value.toISOString().slice(0, 10); }
function romeLocalIso(date, time) {
  const [year, month, day] = date.split('-').map(Number); const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute); let guess = target;
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  for (let i = 0; i < 3; i++) { const parts = Object.fromEntries(formatter.formatToParts(new Date(guess)).map((part) => [part.type, Number(part.value)])); guess += target - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute); }
  return new Date(guess).toISOString();
}
const date = dateOffset(3); const stamp = randomBytes(5).toString('hex');
const admin = await call('/auth/login', 'POST', { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
const visit = await call('/admin/visits', 'POST', { title: 'Percorso di prova', description: 'Verifica consigli e andamento', durationMinutes: 45, ...fixturePeriod() }, admin.accessToken);
const first = await call('/admin/slots', 'POST', { visitTypeId: visit.id, startsAt: romeLocalIso(date, '09:00'), capacity: 10 }, admin.accessToken);
const preferred = await call('/admin/slots', 'POST', { visitTypeId: visit.id, startsAt: romeLocalIso(date, '15:00'), capacity: 10 }, admin.accessToken);
const nearNow = new Date(Date.now() + 10 * 60_000); nearNow.setSeconds(0, 0);
const todaySlot = await call('/admin/slots', 'POST', { visitTypeId: visit.id, startsAt: nearNow.toISOString(), capacity: 10 }, admin.accessToken);
await call(`/admin/visits/${visit.id}`, 'PATCH', { status: 'PUBLISHED' }, admin.accessToken);
const visitorEmail = `ui-inc05-${stamp}@example.test`; const visitorPassword = `${randomBytes(15).toString('base64url')}Aa1!`;
await call('/auth/register', 'POST', { email: visitorEmail, displayName: 'Visitatore demo', password: visitorPassword });
const visitor = await call('/auth/login', 'POST', { email: visitorEmail, password: visitorPassword });
const booking = await call('/me/bookings', 'POST', { slotId: first.id, participants: 2 }, visitor.accessToken);
const checkedInBooking = await call('/me/bookings', 'POST', { slotId: todaySlot.id, participants: 1 }, visitor.accessToken);
await call('/admin/check-ins', 'POST', { method: 'MANUAL', bookingId: checkedInBooking.id }, admin.accessToken);
const today = dateOffset(0);

const evidence = process.env.EVIDENCE_DIR ?? join(root, 'docs/evidence/screenshots'); await mkdir(evidence, { recursive: true });
const dashboardQuery = new URLSearchParams({ from: today, to: date, visitTypeId: visit.id });
const { dailyTrend } = await call(`/admin/dashboard?${dashboardQuery}`, 'GET', undefined, admin.accessToken);
const maxReserved = Math.max(1, ...dailyTrend.map((point) => point.reservedParticipants));
async function verifyDailyChart(page) {
  await page.waitForFunction(({ points, max }) => {
    const columns = [...document.querySelectorAll('.daily-chart [data-date]')];
    if (!columns.length || !points.every((point) => columns.some((column) => column.dataset.date === point.date))) return false;
    return columns.every((column) => {
      const row = points.find((point) => point.date === column.dataset.date);
      const bars = column.querySelector('.day-bars');
      const usableHeight = bars.clientHeight;
      if (!usableHeight) return false;
      const plotted = (selector) => bars.querySelector(selector).getBoundingClientRect().height;
      return Math.abs(plotted('.day-reserved') - (row?.reservedParticipants ?? 0) / max * usableHeight) <= 1
        && Math.abs(plotted('.day-checkin') - (row?.checkedInParticipants ?? 0) / max * usableHeight) <= 1;
    });
  }, { points: dailyTrend, max: maxReserved }, { timeout: 5000 });
}
const browser = await chromium.launch(browserOptions);
const errors = [];
try {
  const publicPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); publicPage.on('pageerror', (error) => errors.push(error.message));
  await publicPage.goto(`${base}/visits/${visit.id}`); await publicPage.getByRole('heading', { name: visit.title }).waitFor();
  if (await publicPage.getByText(/Smart Booking/i).count()) throw new Error('La UI pubblica non deve esporre il nome tecnico della funzione.');
  await publicPage.getByLabel(/Giorno/).fill(date); await publicPage.getByLabel('Numero di visitatori').fill('2'); await publicPage.getByLabel('Orario preferito (facoltativo)').fill('15:00');
  const availability = publicPage.waitForResponse((response) => response.url().includes('preferredTime=') && response.ok());
  await publicPage.getByRole('button', { name: 'Cerca fasce disponibili' }).click();
  await availability;
  await publicPage.waitForFunction(() => document.querySelectorAll('.slot-list li').length === 2);
  const rows = publicPage.locator('.slot-list li'); await rows.first().waitFor();
  if (await rows.count() !== 2) throw new Error(`Attese due fasce pubbliche, trovate ${await rows.count()}`);
  const preferenceTime = new Date(preferred.startsAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
  if (!(await rows.first().innerText()).includes(preferenceTime) || !(await rows.first().innerText()).includes('Suggerita')) throw new Error('Il tie-break per preferenza oraria non ha suggerito la fascia attesa.');
  if (await publicPage.getByRole('button', { name: 'Scegli questa fascia' }).count() !== 2) throw new Error('La UI deve lasciare selezionabili entrambe le fasce.');
  await publicPage.screenshot({ path: join(evidence, 'UC-01_smart-booking.png'), fullPage: true });

  const adminPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); adminPage.on('pageerror', (error) => errors.push(error.message));
  await adminPage.goto(`${base}/auth`); await adminPage.getByLabel('Email').fill(env.ADMIN_EMAIL); await adminPage.getByLabel('Password').fill(env.ADMIN_PASSWORD); await adminPage.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await adminPage.getByRole('heading', { name: /^Ciao,/ }).waitFor(); await adminPage.goto(`${base}/admin/dashboard`);
  await adminPage.getByText('Prenotazioni valide').waitFor();
  await adminPage.getByLabel('Visita', { exact: true }).selectOption(visit.id);
  await adminPage.getByLabel('Dal', { exact: true }).fill(today); await adminPage.getByLabel('Al', { exact: true }).fill(date); await adminPage.getByRole('button', { name: 'Aggiorna' }).click();
  await adminPage.waitForFunction(([fromDate, toDate]) => document.querySelector('.period-caption')?.textContent?.includes(`${fromDate} – ${toDate}`), [today, date]);
  await adminPage.locator('.occupancy-row').first().waitFor();
  const metrics = await adminPage.locator('.kpi-card strong').allTextContents();
  if (metrics[0] !== '2' || metrics[1] !== '3' || metrics[2] !== '1' || !metrics[3].includes('33')) throw new Error(`KPI di affluenza non coerenti con i dati sintetici: ${metrics.join(',')}`);
  for (const title of ['Partecipazione registrata', 'Partecipanti per giornata', 'Affluenza per visita', 'Fasce più richieste']) await adminPage.getByRole('heading', { name: title }).waitFor();
  if (await adminPage.locator('.occupancy-row').count() < 3) throw new Error('La dashboard deve mostrare le fasce demo e quelle sintetiche del periodo.');
  await verifyDailyChart(adminPage);
  await adminPage.screenshot({ path: join(evidence, 'UC-06_dashboard-desktop.png'), fullPage: true });
  const mobilePage = await browser.newPage({ viewport: { width: 390, height: 844 } }); mobilePage.on('pageerror', (error) => errors.push(error.message));
  await mobilePage.goto(`${base}/auth`); await mobilePage.getByLabel('Email').fill(env.ADMIN_EMAIL); await mobilePage.getByLabel('Password').fill(env.ADMIN_PASSWORD); await mobilePage.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await mobilePage.getByRole('heading', { name: /^Ciao,/ }).waitFor(); await mobilePage.goto(`${base}/admin/dashboard`); await mobilePage.getByText('Prenotazioni valide').waitFor();
  await mobilePage.getByLabel('Visita', { exact: true }).selectOption(visit.id);
  await mobilePage.getByLabel('Dal', { exact: true }).fill(today); await mobilePage.getByLabel('Al', { exact: true }).fill(date); await mobilePage.getByRole('button', { name: 'Aggiorna' }).click();
  await mobilePage.waitForFunction(([fromDate, toDate]) => document.querySelector('.period-caption')?.textContent?.includes(`${fromDate} – ${toDate}`), [today, date]);
  if (await mobilePage.locator('.occupancy-row').count() < 3) throw new Error('La dashboard mobile deve mostrare le fasce del periodo.');
  await verifyDailyChart(mobilePage);
  await mobilePage.screenshot({ path: join(evidence, 'UC-06_dashboard-mobile.png'), fullPage: true });
  const guest = await browser.newPage();
  guest.on('pageerror', (error) => errors.push(error.message));
  await guest.goto(`${base}/auth`);
  await guest.getByRole('button', { name: 'Registrati' }).click();
  const email = `ui-visitatore-${stamp}@example.test`;
  await guest.getByLabel('Nome visualizzato').fill('Visitatore di collaudo');
  await guest.getByLabel('Email').fill(email);
  await guest.getByLabel('Password').fill(visitorPassword);
  await guest.getByRole('button', { name: 'Crea account' }).click();
  await guest.getByRole('status').filter({ hasText: 'Ora puoi accedere' }).waitFor();
  await guest.getByLabel('Email').fill(email);
  await guest.getByLabel('Password').fill(visitorPassword);
  await guest.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await guest.getByRole('heading', { name: /^Ciao,/ }).waitFor();
  await guest.goto(`${base}/visits/${visit.id}`);
  await guest.locator('.slot-list li').first().waitFor();
  await guest.getByLabel(/Giorno/).fill(date);
  await guest.getByRole('button', { name: 'Cerca fasce disponibili' }).click();
  await guest.getByRole('button', { name: 'Scegli questa fascia' }).first().waitFor();
  await guest.getByLabel('Numero di visitatori').fill('2');
  await guest.getByRole('button', { name: 'Scegli questa fascia' }).first().waitFor({ state: 'hidden' });
  await guest.getByRole('button', { name: 'Cerca fasce disponibili' }).click();
  const chosen = guest.locator('.slot-list li').filter({ hasText: preferenceTime });
  await chosen.getByRole('button', { name: 'Scegli questa fascia' }).click();
  await guest.getByRole('status').filter({ hasText: 'Prenotazione confermata' }).waitFor();
  await guest.screenshot({ path: join(evidence, 'UC-02_booking_confirmation.png'), fullPage: true });
  await guest.getByRole('link', { name: 'Apri le tue prenotazioni' }).click();
  await guest.getByRole('heading', { name: visit.title }).waitFor();
  guest.once('dialog', (dialog) => dialog.accept());
  await guest.getByRole('button', { name: 'Annulla', exact: true }).click();
  await guest.getByText('Non ci sono prenotazioni in questa sezione.').waitFor();
  await guest.getByLabel('Mostra').selectOption('cancelled');
  await guest.locator('.booking-list').getByText(/Annullata/).waitFor();
  await guest.screenshot({ path: join(evidence, 'UC-03_booking_cancelled.png'), fullPage: true });

  await call(`/me/bookings/${booking.id}/cancel`, 'POST', undefined, visitor.accessToken);
  await call(`/admin/visits/${visit.id}`, 'PATCH', { status: 'ARCHIVED' }, admin.accessToken);
  if (errors.length) throw new Error(`Errori JavaScript browser: ${errors.join('; ')}`);
  console.log('OK: UI pubblica ordina e lascia scegliere le fasce; dashboard mostra grafici di presenze, andamento giornaliero, confronto visite e fasce in desktop e mobile.');
} finally { await browser.close(); }
