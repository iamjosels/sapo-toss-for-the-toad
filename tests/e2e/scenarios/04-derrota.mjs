import { ARTIFACTS, newPage } from '../harness.mjs';
import { settle, state, waitFor, waitScreen } from '../flow.mjs';

/** Partida guionada hasta la derrota: ocho tiros a la madera agotan los tiros de la mesa 1. */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1920, height: 1080 });
  await page.goto(`${url}?seed=7`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.evaluate(() => window.__SAPO_TEST__.play(7));
  await waitScreen(page, 'table');
  for (let i = 0; i < 8; i++) {
    const ok = await page.evaluate(() => window.__SAPO_TEST__.throwAtCell(3, 1, 0, (Math.random() - 0.5) * 0.02, 0));
    if (!ok) throw new Error(`No se pudo lanzar la moneda ${i + 1}`);
    await waitFor(page, () => !window.__SAPO_TEST__.busy());
    if (i === 5) {
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${ARTIFACTS}04-pocos-tiros.png` });
    }
  }
  await waitScreen(page, 'defeat');
  await settle(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}04-derrota.png` });
  const run = await state(page);
  if (run.phase !== 'lost' || run.table.throwsLeft !== 0) throw new Error('No terminó en derrota sin tiros');
  const title = await page.locator('[data-screen="defeat"] .chicha').textContent();
  if (!title?.includes('TIROS')) throw new Error(`Título de derrota inesperado: ${title}`);
  const advice = await page.locator('.summary__advice').textContent();
  if (!advice) throw new Error('Falta el consejo de la derrota');
  await page.getByRole('button', { name: 'Volver al título' }).click();
  await waitScreen(page, 'title');
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
