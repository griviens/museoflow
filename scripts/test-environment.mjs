import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export const root = fileURLToPath(new URL('../', import.meta.url));
const envText = await readFile(join(root, '.env'), 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return '';
  throw error;
});
const entries = envText.split(/\r?\n/).flatMap((line) => {
  const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
  return match ? [[match[1], match[2].trim().replace(/^(['"])(.*)\1$/, '$2')]] : [];
});

export const env = { ...Object.fromEntries(entries), ...process.env };
export const base = (env.BASE_URL || `https://localhost:${env.APP_PORT || 3000}`).replace(/\/$/, '');
export const browserOptions = {
  headless: true,
  ...(env.CHROME_EXECUTABLE_PATH ? { executablePath: env.CHROME_EXECUTABLE_PATH } : { channel: 'chrome' }),
  args: env.CHROME_TLS_SPKI ? [`--ignore-certificate-errors-spki-list=${env.CHROME_TLS_SPKI}`] : [],
};

export function fixturePeriod() {
  const now = Date.now();
  return {
    availableFrom: new Date(now - 86_400_000).toISOString(),
    availableUntil: new Date(now + 30 * 86_400_000).toISOString(),
  };
}
