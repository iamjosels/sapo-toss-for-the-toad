import { ARTIFACTS, newPage } from '../harness.mjs';
import { skipTutorial, waitFor, waitScreen } from '../flow.mjs';

/** Registra la mira cuadro a cuadro desde la página: tonos vistos, destello máximo y escala del anillo. */
const sampleAim = (page, ms) =>
  page.evaluate(
    (duration) =>
      new Promise((resolve) => {
        const tones = new Set();
        let lock = 0;
        let ringMin = Infinity;
        let ringMax = 0;
        const start = performance.now();
        const tick = () => {
          const state = window.__SAPO_TEST__.aimState();
          tones.add(state.tone);
          lock = Math.max(lock, state.lock);
          ringMin = Math.min(ringMin, state.ring);
          ringMax = Math.max(ringMax, state.ring);
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve({ tones: [...tones], lock, ringMin, ringMax });
        };
        tick();
      }),
    ms,
  );

/**
 * La línea de tiro con el mouse de verdad: camino tenue al apuntar; al cargar, el anillo de pulso se abre y se cierra
 * con la barra, destella al cruzar el centro y el camino toma el tono de la barra. Cancelar con Esc no lanza.
 */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1600, height: 900 });
  await skipTutorial(page);
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.evaluate(() => window.__SAPO_TEST__.play(3));
  await waitScreen(page, 'table');
  await page.waitForTimeout(1200);

  const hole = await page.evaluate(() => window.__SAPO_TEST__.projectCell(0, 1));
  await page.mouse.move(hole.x, hole.y, { steps: 5 });
  await page.waitForTimeout(300);
  const idle = await page.evaluate(() => window.__SAPO_TEST__.aimState());
  if (idle.tone !== 'close' || idle.lock !== 0) {
    throw new Error(`Apuntando sin cargar, la mira debía estar tranquila: ${JSON.stringify(idle)}`);
  }
  await page.screenshot({ path: `${ARTIFACTS}11-apuntando.png` });

  const before = await page.evaluate(() => window.__SAPO_TEST__.state().table.throwsLeft);
  if (typeof before !== 'number') throw new Error('No se pudo leer cuántos tiros quedan');
  await page.mouse.down();
  const charging = await sampleAim(page, 1500);
  await page.screenshot({ path: `${ARTIFACTS}11-cargando.png` });
  if (!charging.tones.includes('far') || !charging.tones.includes('close')) {
    throw new Error(`El tono de la mira no siguió a la barra: ${charging.tones.join(', ')}`);
  }
  if (charging.lock < 0.9) throw new Error(`El anillo no destelló al cruzar el centro (máximo ${charging.lock})`);
  if (charging.ringMin > 1.4 || charging.ringMax < 2.5) {
    throw new Error(`El anillo de pulso no se abrió y cerró: ${charging.ringMin} a ${charging.ringMax}`);
  }
  // Esc cancela la carga: al soltar no sale ninguna moneda.
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({
    screen: window.__SAPO_TEST__.screen(),
    throwsLeft: window.__SAPO_TEST__.state().table.throwsLeft,
  }));
  if (after.screen !== 'table' || after.throwsLeft !== before) {
    throw new Error(`Cancelar con Esc lanzó o cambió de pantalla: ${JSON.stringify(after)}`);
  }

  // Cambiar de ventana a mitad de la carga la cancela: antes la barra quedaba corriendo.
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(100);
  const afterBlur = await page.evaluate(() => document.querySelector('.pulse')?.classList.contains('is-active'));
  await page.mouse.up();
  if (afterBlur) throw new Error('Al perder el foco a mitad de la carga, la barra siguió corriendo');

  // Apuntar más allá de la mesa: la retícula se queda pegada al borde, que es adonde va el tiro.
  await page.mouse.move(800, 8, { steps: 3 });
  await page.waitForTimeout(150);
  const edge = await page.evaluate(() => window.__SAPO_TEST__.aimState().reticle);
  const limit = 0.61 / 2 + 0.08 + 1e-3;
  if (!edge || Math.abs(edge.x) > limit || Math.abs(edge.z) > limit) {
    throw new Error(`Fuera de la mesa, la retícula quedó lejos del borde: ${JSON.stringify(edge)}`);
  }

  // Sobre la boca del sapo la retícula mira a la cámara.
  const mouth = await page.evaluate(() => window.__SAPO_TEST__.projectMouth());
  await page.mouse.move(mouth.x, mouth.y, { steps: 5 });
  await page.waitForTimeout(250);
  await page.mouse.down();
  await page.waitForTimeout(320);
  await page.screenshot({ path: `${ARTIFACTS}11-boca.png` });
  await page.keyboard.press('Escape');
  await page.mouse.up();

  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
  await page.close();
};
