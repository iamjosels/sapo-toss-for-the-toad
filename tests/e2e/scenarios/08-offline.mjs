import { existsSync } from 'node:fs';
import { ARTIFACTS, newPage } from '../harness.mjs';

const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
const OFFLINE = new URL('../../../dist-offline/sapo-offline.html', import.meta.url);

/** El HTML de respaldo abre con doble clic (file://), sin servidor ni internet, y se puede jugar. */
export default async ({ browser }) => {
  if (!existsSync(OFFLINE)) throw new Error('Falta dist-offline/sapo-offline.html. Corre npm run build:offline.');
  const { page, errors } = await newPage(browser, { width: 1366, height: 768 });
  const requests = [];
  page.on('request', (req) => {
    if (!req.url().startsWith('file:') && !req.url().startsWith('data:') && !req.url().startsWith('blob:')) {
      requests.push(req.url());
    }
  });
  await page.goto(`${OFFLINE.href}?seed=5`);
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.getByRole('button', { name: 'Jugar' }).click();
  await waitFor(page, () => window.__SAPO_TEST__.screen() === 'table');
  // Primera vez: el tutorial está activo; el tiro funciona igual debajo del foco.
  await waitFor(page, () => window.__SAPO_TEST__.tutorialStep() === 'goal');
  const ok = await page.evaluate(() => window.__SAPO_TEST__.throwAtMouth());
  if (!ok) throw new Error('No se pudo lanzar en el build offline');
  await waitFor(page, () => !window.__SAPO_TEST__.busy());
  const state = await page.evaluate(() => window.__SAPO_TEST__.state());
  if (state.stats.throws !== 1) throw new Error(`Se esperaba 1 tiro registrado, hay ${state.stats.throws}`);
  await page.screenshot({ path: `${ARTIFACTS}08-offline.png` });
  if (requests.length) throw new Error(`El build offline pidió recursos de red:\n${requests.join('\n')}`);
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
