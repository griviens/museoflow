import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const envText = await readFile(join(root, '.env'), 'utf8');
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => line && !line.trim().startsWith('#') && line.includes('=')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
const base = process.env.BASE_URL ?? `http://localhost:${env.APP_PORT || 3000}`;
const chromiumPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: chromiumPath });
const evidence = join(root, 'docs/evidence/screenshots'); await mkdir(evidence, { recursive: true });
const errors = [];
async function expectLink(page, href, visible) {
  const link = page.locator(`nav a[href="${href}"]`);
  const count = await link.count();
  if ((count > 0) !== visible) throw new Error(`Link ${href} ${visible ? 'non visibile' : 'visibile'} per il profilo attuale.`);
}
async function signIn(page, role) {
  await page.goto(`${base}/auth`);
  const prefix = role.toUpperCase();
  await page.getByLabel('Email').fill(env[`${prefix}_EMAIL`]);
  await page.getByLabel('Password').fill(env[`${prefix}_PASSWORD`]);
  await page.locator('form').getByRole('button', { name: 'Accedi' }).click();
  await page.getByText(`Ruolo: ${role.toUpperCase()}`).waitFor();
  const profileLinks = page.locator('section.profile a');
  const hasProfileLink = async (href) => (await page.locator(`section.profile a[href="${href}"]`).count()) > 0;
  if (!(await hasProfileLink('/visits'))) throw new Error(`Catalogo assente nel profilo ${role}.`);
  if ((await hasProfileLink('/account/bookings')) !== (role === 'visitor')) throw new Error(`Link prenotazioni non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/admin/check-in')) !== (role === 'operator' || role === 'admin')) throw new Error(`Link check-in non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/admin/catalog')) !== (role === 'admin') || (await hasProfileLink('/admin/dashboard')) !== (role === 'admin')) throw new Error(`Link amministrativi non coerenti con il profilo ${role}.`);
  await page.getByRole('link', { name: '← MuseoFlow' }).click();
  await page.getByRole('navigation', { name: 'Navigazione' }).waitFor();
  await page.getByRole('link', { name: 'Esplora le visite' }).waitFor();
  const roleLink = role === 'visitor' ? '/account/bookings' : role === 'operator' ? '/admin/check-in' : '/admin/catalog';
  await page.locator(`nav a[href="${roleLink}"]`).waitFor();
}
try {
  const anonymous = await browser.newPage({ viewport: { width: 1365, height: 900 } }); anonymous.on('pageerror', (error) => errors.push(error.message));
  await anonymous.goto(base); await anonymous.getByRole('link', { name: 'Accedi o registrati' }).waitFor();
  await expectLink(anonymous, '/admin/catalog', false); await expectLink(anonymous, '/admin/check-in', false); await expectLink(anonymous, '/admin/dashboard', false); await expectLink(anonymous, '/account/bookings', false);

  const visitor = await browser.newPage(); visitor.on('pageerror', (error) => errors.push(error.message)); await signIn(visitor, 'visitor');
  await expectLink(visitor, '/account/bookings', true); await expectLink(visitor, '/admin/check-in', false); await expectLink(visitor, '/admin/catalog', false); await expectLink(visitor, '/admin/dashboard', false);
  await visitor.getByRole('link', { name: /Profilo/ }).click(); await visitor.getByRole('link', { name: 'Le mie prenotazioni' }).waitFor();
  if (await visitor.locator('section.profile a[href^="/admin/"]').count()) throw new Error('Il profilo VISITOR espone link amministrativi.');

  const operator = await browser.newPage(); operator.on('pageerror', (error) => errors.push(error.message)); await signIn(operator, 'operator');
  await expectLink(operator, '/admin/check-in', true); await expectLink(operator, '/admin/catalog', false); await expectLink(operator, '/admin/dashboard', false); await expectLink(operator, '/account/bookings', false);

  const admin = await browser.newPage({ viewport: { width: 1365, height: 900 } }); admin.on('pageerror', (error) => errors.push(error.message)); await signIn(admin, 'admin');
  await expectLink(admin, '/admin/catalog', true); await expectLink(admin, '/admin/check-in', true); await expectLink(admin, '/admin/dashboard', true); await expectLink(admin, '/account/bookings', false);
  await admin.screenshot({ path: join(evidence, 'UC-08_menu-admin.png'), fullPage: true });
  await admin.getByRole('button', { name: 'Esci' }).click();
  await admin.getByRole('link', { name: 'Accedi o registrati' }).waitFor(); await expectLink(admin, '/admin/dashboard', false); await expectLink(admin, '/admin/catalog', false);
  if (errors.length) throw new Error(`Errori JavaScript browser: ${errors.join('; ')}`);
  console.log('OK: menu anonimo, VISITOR, OPERATOR e ADMIN limitati ai link consentiti; logout rimuove le voci riservate.');
} finally { await browser.close(); }
