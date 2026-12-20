import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const envText = await readFile(join(root, '.env'), 'utf8');
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => line && !line.trim().startsWith('#') && line.includes('=')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
const base = process.env.BASE_URL ?? `http://localhost:${env.APP_PORT || 3000}`;
const date = new Date(Date.now() + 15 * 86400000);
const dateText = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const timeText = `${dateText}T11:00`;
const title = `Visita di collaudo ${randomBytes(3).toString('hex')}`;
const evidence = process.env.EVIDENCE_DIR ?? join(root, 'docs/evidence/screenshots'); await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ headless: true, args: process.env.CHROME_TLS_SPKI ? [
  `--ignore-certificate-errors-spki-list=${process.env.CHROME_TLS_SPKI}`,
] : [], executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } }); page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${base}/auth`);
  await page.getByLabel('Email').fill(env.ADMIN_EMAIL); await page.getByLabel('Password').fill(env.ADMIN_PASSWORD);
  await page.locator('form').getByRole('button', { name: 'Accedi' }).click(); await page.getByRole('heading', { name: /^Ciao,/ }).waitFor();
  await page.goto(`${base}/admin/catalog`);
  await page.getByLabel('Titolo').fill(title); await page.getByLabel('Descrizione').fill('Descrizione sintetica per la verifica browser.');
  await page.getByLabel('Durata (minuti)').fill('45'); await page.getByRole('button', { name: 'Crea bozza' }).click();
  await page.getByText(title, { exact: true }).waitFor();
  await page.getByLabel('Dal', { exact: true }).fill(dateText); await page.getByLabel('Al', { exact: true }).fill(dateText);
  await page.getByRole('button', { name: 'Salva modifiche' }).click();
  await page.getByText('Visita aggiornata.').waitFor();
  await page.getByLabel('Data e ora (Europa/Roma)').fill(timeText); await page.getByLabel('Capienza').fill('12');
  await page.getByRole('button', { name: 'Crea fascia' }).click(); await page.getByText('Fascia creata, durata 45 minuti.').waitFor();
  const slot = page.locator('.admin-row').filter({ hasText: 'capienza 12' }); await slot.first().waitFor();
  await page.getByRole('button', { name: 'Pubblica' }).click(); await page.getByText('Visita pubblicata.').waitFor();
  await slot.first().getByRole('button', { name: 'Chiudi' }).click(); await page.getByText('Fascia aggiornata: CLOSED.').waitFor();
  await page.screenshot({ path: join(evidence, 'UC-04_admin-catalog.png'), fullPage: true });
  await page.goto(`${base}/admin/dashboard`); await page.getByText('Prenotazioni valide').waitFor();
  await page.getByLabel('Dal', { exact: true }).fill(dateText); await page.getByLabel('Al', { exact: true }).fill(dateText);
  await page.getByRole('button', { name: 'Aggiorna' }).click(); await page.locator('.occupancy-row').first().waitFor();
  await page.screenshot({ path: join(evidence, 'UC-06_dashboard-hardening.png'), fullPage: true });
  if (errors.length) throw new Error(`Errori JavaScript browser: ${errors.join('; ')}`);
  console.log('OK: ADMIN login UI, crea/pubblica visita, crea/chiude fascia, apre dashboard e salva evidenze UC-04/UC-06.');
} finally { await browser.close(); }
