import { ARTIFACTS, newPage } from '../harness.mjs';

const waitFor = async (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
const waitIdle = (page) => waitFor(page, () => !window.__SAPO_TEST__.busy());
const info = (page) => page.evaluate(() => window.__SAPO_TEST__.info());

/** Render de la mesa: resolución del mundo, cambio de pixelado en caliente, lanzamientos y capturas para el GDD. */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1920, height: 1080 });
  await page.goto(`${url}?seed=20261129`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.evaluate(() => window.__SAPO_TEST__.play(20261129));
  await waitFor(page, () => window.__SAPO_TEST__.screen() === 'table');
  await page.waitForTimeout(800);

  const base = await info(page);
  if (base.world.width !== 640 || base.world.height !== 360 || base.world.factor !== 3) {
    throw new Error(`Se esperaba 640 × 360 a ×3 y salió ${JSON.stringify(base.world)}`);
  }
  await page.mouse.move(960, 560);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}02-mesa-1080p.png` });

  // Cambiar el pixelado en caliente no rompe la escena.
  for (const scale of [2, 4, 'off', 3]) {
    await page.evaluate((s) => window.__SAPO_TEST__.setPixelScale(s), scale);
    await page.waitForTimeout(250);
    const current = await info(page);
    if (current.pixelScale !== scale) throw new Error(`La escala no cambió a ${scale}`);
    await page.screenshot({ path: `${ARTIFACTS}02-pixelado-${scale}.png` });
  }

  // Lanzamientos reales con el gancho de pruebas.
  const hit = await page.evaluate(() => window.__SAPO_TEST__.throwAtCell(0, 3, 0));
  if (!hit) throw new Error('No se pudo lanzar');
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${ARTIFACTS}02-moneda-en-vuelo.png` });
  await waitIdle(page);
  const afterHit = await page.evaluate(() => window.__SAPO_TEST__.state());
  if (afterHit.table.score !== 250) throw new Error(`Se esperaban 250 puntos y hay ${afterHit.table.score}`);

  await page.evaluate(() => window.__SAPO_TEST__.throwAtCell(3, 1, 0));
  await waitFor(page, () => window.__SAPO_TEST__.info().coins > 0);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${ARTIFACTS}02-moneda-en-la-madera.png` });
  await waitIdle(page);

  await page.evaluate(() => window.__SAPO_TEST__.setZoom(1));
  await page.evaluate(() => window.__SAPO_TEST__.toadWide());
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${ARTIFACTS}02-zoom-sapo.png` });
  await page.evaluate(() => window.__SAPO_TEST__.setZoom(0));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ARTIFACTS}02-mesa-16x10.png` });

  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
