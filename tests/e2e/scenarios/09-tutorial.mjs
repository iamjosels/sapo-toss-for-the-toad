import { ARTIFACTS, newPage } from '../harness.mjs';
import { settle, waitFor, waitScreen } from '../flow.mjs';

const step = (page) => page.evaluate(() => window.__SAPO_TEST__.tutorialStep());
const expectCounter = async (page, expected) => {
  const counter = await page.evaluate(() => document.querySelector('.coach__counter')?.textContent);
  if (counter !== expected) throw new Error(`El contador del tutorial dice "${counter}" y debía decir "${expected}"`);
};
const waitStep = (page, id) => waitFor(page, (s) => window.__SAPO_TEST__.tutorialStep() === s, id);

/**
 * El tutorial de la primera vez con el mouse de verdad: cada paso espera la acción del jugador. Sigue con la
 * explicación de la cuenta y la primera visita a La Cantina, y queda guardado como visto.
 */
export default async ({ browser, url }) => {
  // Tamaño de una laptop de 14" con escala de Windows al 150 %: el caso más común entre quienes lo prueban.
  const { page, errors } = await newPage(browser, { width: 1366, height: 650 });
  await page.goto(`${url}?seed=21`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.getByRole('button', { name: 'Jugar' }).click();
  await waitScreen(page, 'table');
  await waitStep(page, 'goal');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-meta.png` });
  await expectCounter(page, '1 / 8');

  // Un jugador impaciente hace clic en la mesa mientras lee: no lanza y el botón "Siguiente" le avisa.
  const hole = await page.evaluate(() => window.__SAPO_TEST__.projectCell(4, 1));
  await page.mouse.move(hole.x, hole.y);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.waitForTimeout(150);
  const blocked = await page.evaluate(() => ({
    step: window.__SAPO_TEST__.tutorialStep(),
    throwsLeft: window.__SAPO_TEST__.state().table.throwsLeft,
    nudged: document.querySelector('.coach__bubble')?.classList.contains('is-nudge'),
  }));
  if (blocked.step !== 'goal' || blocked.throwsLeft !== 8 || !blocked.nudged) {
    throw new Error(`Un clic mientras se lee no debe lanzar: ${JSON.stringify(blocked)}`);
  }
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await waitStep(page, 'throws');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await waitStep(page, 'aim');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-apunta.png` });

  // Pasar el mouse por otra parte de la mesa no cierra "Apunta": hay que llegar al agujero de 80.
  const elsewhere = await page.evaluate(() => window.__SAPO_TEST__.projectCell(2, 0));
  await page.mouse.move(elsewhere.x, elsewhere.y, { steps: 6 });
  await page.waitForTimeout(200);
  if ((await step(page)) !== 'aim') throw new Error('"Apunta" se cerró sin llegar al agujero de 80');
  await page.mouse.move(hole.x, hole.y, { steps: 6 });
  await waitStep(page, 'charge');
  await expectCounter(page, '4 / 8');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-barra.png` });
  // Se vuelve a apuntar justo antes de cargar y se confirma que debajo del mouse está la mesa y no el cartel.
  const target = await page.evaluate(() => window.__SAPO_TEST__.projectCell(4, 1));
  await page.mouse.move(target.x, target.y);
  const under = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, target);
  if (under !== 'CANVAS') throw new Error(`El paso de cargar tapa la mesa: debajo del mouse hay ${under}`);
  await page.mouse.down();
  // La barra empieza en un extremo y pasa por el centro a 1/(4·0.9) s.
  await page.waitForTimeout(278);
  await page.mouse.up();
  try {
    await waitFor(page, () => window.__SAPO_TEST__.tutorialStep() !== 'charge');
  } catch {
    const state = await page.evaluate(() => ({
      step: window.__SAPO_TEST__.tutorialStep(),
      screen: window.__SAPO_TEST__.screen(),
      busy: window.__SAPO_TEST__.busy(),
      phase: window.__SAPO_TEST__.state().phase,
      fps: window.__SAPO_TEST__.info().fps,
    }));
    await page.screenshot({ path: `${ARTIFACTS}09-tutorial-fallo.png` });
    throw new Error(`El tiro del tutorial no salió: ${JSON.stringify(state)}`);
  }
  // Mientras la moneda vuela no hay cartel ni sombra: se ve la jugada completa.
  const flying = await page.evaluate(() => ({
    step: window.__SAPO_TEST__.tutorialStep(),
    coachHidden: document.querySelector('.coach')?.hidden,
  }));
  if (flying.step === 'flight' && !flying.coachHidden) throw new Error('El cartel tapa la moneda en el aire');
  await waitFor(page, () => !window.__SAPO_TEST__.busy());
  await waitFor(page, () => ['captured', 'missed'].includes(window.__SAPO_TEST__.tutorialStep()));
  await expectCounter(page, '5 / 8');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-resultado.png` });
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await waitStep(page, 'toad');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-sapo.png` });

  // Termina la mesa con el gancho y revisa la cuenta y La Cantina. En los pasos de lectura se pasa con
  // "Siguiente", como haría una persona.
  let guard = 0;
  while ((await page.evaluate(() => window.__SAPO_TEST__.state().phase)) === 'playing' && guard++ < 10) {
    const current = await step(page);
    if (current === 'multiplier' || current === 'done') {
      await page.getByRole('button', { name: 'Siguiente' }).click();
      await page.waitForTimeout(150);
      continue;
    }
    await page.evaluate(() => window.__SAPO_TEST__.throwAtMouth());
    await waitFor(page, () => !window.__SAPO_TEST__.busy());
  }
  await waitScreen(page, 'tableResult');
  await settle(page);
  await waitStep(page, 'payout');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ARTIFACTS}09-tutorial-cuenta.png` });
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.locator('.receipt__continue').click();
  await waitScreen(page, 'cantina');
  await waitStep(page, 'wallet');
  await settle(page);
  for (const id of ['wallet', 'offers', 'board', 'reroll', 'next']) {
    await waitStep(page, id);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${ARTIFACTS}09-tutorial-cantina-${id}.png` });
    await page.getByRole('button', { name: 'Siguiente' }).click();
  }
  if ((await step(page)) !== null) throw new Error('El tutorial de La Cantina no terminó');
  const settings = await page.evaluate(() => window.__SAPO_TEST__.settings());
  if (!settings.tutorialDone || !settings.shopTutorialDone) throw new Error('El tutorial no quedó guardado como visto');

  // Con el tutorial visto, la siguiente partida empieza sin foco.
  await page.reload({ waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await page.getByRole('button', { name: 'Jugar' }).click();
  await waitScreen(page, 'table');
  await page.waitForTimeout(400);
  if ((await step(page)) !== null) throw new Error('El tutorial apareció otra vez');
  await page.evaluate(() => localStorage.clear());
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
