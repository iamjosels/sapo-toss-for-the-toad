import { newPage } from '../harness.mjs';

const waitFor = (page, fn, arg, timeout = 30000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });

/**
 * Reiniciar la partida varias veces no debe acumular geometrías ni texturas en la GPU,
 * y la física debe quedarse dentro del presupuesto de 2 ms por cuadro mientras la moneda vuela.
 * Cada reinicio reconstruye el tablero, cambia el ambiente y lanza monedas nuevas.
 */
const PHYSICS_BUDGET_MS = 2;
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1280, height: 720 });
  await page.goto(`${url}?seed=11`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);

  const physics = [];
  const cycle = async () => {
    await page.evaluate(() => window.__SAPO_TEST__.restart());
    await waitFor(page, () => window.__SAPO_TEST__.screen() === 'table');
    const ok = await page.evaluate(() => window.__SAPO_TEST__.throwAtCell(3, 1, 0, 0, 0));
    if (!ok) throw new Error('No se pudo lanzar tras reiniciar');
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(80);
      physics.push(await page.evaluate(() => window.__SAPO_TEST__.info().physicsMs));
    }
    await waitFor(page, () => !window.__SAPO_TEST__.busy());
    await page.waitForTimeout(150);
    return page.evaluate(() => window.__SAPO_TEST__.info().memory);
  };

  await page.evaluate(() => window.__SAPO_TEST__.play(11));
  await waitFor(page, () => window.__SAPO_TEST__.screen() === 'table');
  const baseline = await cycle();
  const samples = [];
  for (let i = 0; i < 6; i++) samples.push(await cycle());
  const last = samples.at(-1);
  if (last.geometries > baseline.geometries || last.textures > baseline.textures) {
    throw new Error(
      `La memoria de GPU creció tras reiniciar: base ${JSON.stringify(baseline)} → ${JSON.stringify(samples)}`,
    );
  }
  const worst = Math.max(...physics);
  if (worst > PHYSICS_BUDGET_MS) throw new Error(`Física sobre presupuesto: ${worst.toFixed(2)} ms por cuadro`);
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
