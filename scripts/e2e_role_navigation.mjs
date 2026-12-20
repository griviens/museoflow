import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const envText = await readFile(join(root, '.env'), 'utf8');
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => line && !line.trim().startsWith('#') && line.includes('=')).map((line) => { const i = line.indexOf('='); return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
const base = process.env.BASE_URL ?? `http://localhost:${env.APP_PORT || 3000}`;
const chromiumPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, args: process.env.CHROME_TLS_SPKI ? [
  `--ignore-certificate-errors-spki-list=${process.env.CHROME_TLS_SPKI}`,
] : [], executablePath: chromiumPath });
const evidence = process.env.EVIDENCE_DIR ?? join(root, 'docs/evidence/screenshots'); await mkdir(evidence, { recursive: true });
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
  await page.getByRole('heading', { name: /^Ciao,/ }).waitFor();
  await page.getByRole('navigation', { name: 'Navigazione' }).waitFor();
  const roleLink = role === 'visitor' ? '/account/bookings' : role === 'operator' ? '/admin/check-in' : '/admin/catalog';
  await page.locator(`nav a[href="${roleLink}"]`).waitFor();
}
async function verifyProfile(page, role) {
  await page.getByRole('link', { name: 'Profilo', exact: true }).click();
  await page.getByText(role === 'visitor' ? 'Visitatore' : role === 'operator' ? 'Operatore' : 'Amministratore', { exact: true }).first().waitFor();
  await page.screenshot({ path: join(evidence, `UC-08_profile-${role}.png`), fullPage: true });
  const hasProfileLink = async (href) => (await page.locator(`nav.profile-destinations a[href="${href}"]`).count()) > 0;
  if ((await hasProfileLink('/visits')) !== (role === 'visitor')) throw new Error(`Catalogo non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/account/bookings')) !== (role === 'visitor')) throw new Error(`Link prenotazioni non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/admin/check-in')) !== (role === 'operator' || role === 'admin')) throw new Error(`Link check-in non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/operator/availability')) !== (role === 'operator')) throw new Error(`Consultazione disponibilità non coerente con il profilo ${role}.`);
  if ((await hasProfileLink('/admin/catalog')) !== (role === 'admin') || (await hasProfileLink('/admin/dashboard')) !== (role === 'admin')) throw new Error(`Link amministrativi non coerenti con il profilo ${role}.`);
  await page.getByRole('link', { name: '← MuseoFlow' }).click();
  await page.getByRole('heading', { name: /^Ciao,/ }).waitFor();
}

try {
  const anonymous = await browser.newPage({ viewport: { width: 1365, height: 900 } }); anonymous.on('pageerror', (error) => errors.push(error.message));
  await anonymous.goto(base); await anonymous.getByRole('link', { name: 'Accedi o registrati' }).waitFor();
  await expectLink(anonymous, '/admin/catalog', false); await expectLink(anonymous, '/admin/check-in', false); await expectLink(anonymous, '/admin/dashboard', false); await expectLink(anonymous, '/account/bookings', false);

  const visitor = await browser.newPage(); visitor.on('pageerror', (error) => errors.push(error.message)); await signIn(visitor, 'visitor');
  await expectLink(visitor, '/account/bookings', true); await expectLink(visitor, '/admin/check-in', false); await expectLink(visitor, '/admin/catalog', false); await expectLink(visitor, '/admin/dashboard', false);
  await visitor.screenshot({ path: join(evidence, 'UC-08_landing-visitor.png'), fullPage: true });
  await verifyProfile(visitor, 'visitor');
  const mobileVisitor = await browser.newPage({ viewport: { width: 390, height: 844 } }); mobileVisitor.on('pageerror', (error) => errors.push(error.message)); await signIn(mobileVisitor, 'visitor');
  const mobileWidth = await mobileVisitor.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  if (mobileWidth.document > mobileWidth.viewport) throw new Error(`La landing mobile eccede la viewport: ${mobileWidth.document} > ${mobileWidth.viewport}`);
  await mobileVisitor.screenshot({ path: join(evidence, 'UC-08_landing-mobile.png'), fullPage: true });

  const operator = await browser.newPage(); operator.on('pageerror', (error) => errors.push(error.message)); await signIn(operator, 'operator');
  await verifyProfile(operator, 'operator');
  await expectLink(operator, '/admin/check-in', true); await expectLink(operator, '/operator/availability', true); await expectLink(operator, '/visits', false); await expectLink(operator, '/admin/catalog', false); await expectLink(operator, '/admin/dashboard', false); await expectLink(operator, '/account/bookings', false);
  await operator.goto(`${base}/admin/check-in`); await operator.getByRole('heading', { name: 'Verifica QR' }).waitFor();
  await operator.getByRole('heading', { name: 'Ricerca manuale' }).waitFor();
  if (await operator.getByRole('button', { name: 'Annulla prenotazione' }).count()) throw new Error('OPERATOR vede l’annullamento prenotazione.');
  await operator.goto(`${base}/operator/availability`); await operator.getByRole('heading', { name: 'Disponibilità visite' }).waitFor(); await operator.getByLabel('Giornata').waitFor();
  await operator.getByLabel('Visita', { exact: true }).selectOption({ label: 'Il museo in famiglia' });
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
  await operator.getByLabel('Giornata').fill(tomorrow);
  await operator.locator('.operator-slot').first().waitFor();
  if (await operator.getByRole('button', { name: /Crea|Salva|Archivia/ }).count()) throw new Error('La programmazione operativa deve essere in sola lettura.');
  await operator.screenshot({ path: join(evidence, 'UC-05_operator-availability.png'), fullPage: true });

  const admin = await browser.newPage({ viewport: { width: 1365, height: 900 } }); admin.on('pageerror', (error) => errors.push(error.message)); await signIn(admin, 'admin');
  await verifyProfile(admin, 'admin');
  await expectLink(admin, '/admin/catalog', true); await expectLink(admin, '/admin/check-in', true); await expectLink(admin, '/admin/dashboard', true); await expectLink(admin, '/account/bookings', false);
  await admin.screenshot({ path: join(evidence, 'UC-08_menu-admin.png'), fullPage: true });
  await admin.getByRole('button', { name: 'Esci' }).click();
  await admin.getByRole('link', { name: 'Accedi o registrati' }).waitFor(); await expectLink(admin, '/admin/dashboard', false); await expectLink(admin, '/admin/catalog', false);
  if (errors.length) throw new Error(`Errori JavaScript browser: ${errors.join('; ')}`);
  console.log('OK: menu anonimo, VISITOR, OPERATOR e ADMIN filtrati per ruolo; disponibilità operative in sola lettura, landing mobile senza overflow e logout senza voci riservate.');
} finally { await browser.close(); }
