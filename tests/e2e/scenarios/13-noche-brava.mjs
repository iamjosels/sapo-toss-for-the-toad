import { ARTIFACTS, newPage } from '../harness.mjs';
import { checkOverflow, collectReceipt, shoot, skipTutorial, state, waitFor, waitScreen } from '../flow.mjs';

/** Progreso con la Noche brava abierta. */
const VETERAN = {
  bestScore: 18250,
  bestTable: 9,
  bestThrow: 2000,
  runsPlayed: 6,
  runsWon: 1,
  bossesBeaten: ['cobradora', 'tiaRebaja', 'donCerrojo'],
  saposTotal: 31,
  bravaWon: 0,
};

const party = (page) => page.evaluate(() => window.__SAPO_TEST__.party());
const stakes = (page) => page.evaluate(() => document.body.dataset.stakes);
const pseudo = (page, selector, which) =>
  page.$eval(selector, (element, part) => getComputedStyle(element, part).content, which);

/**
 * La Noche brava se siente como fiesta. Mismas reglas y mismas piezas, otra noche:
 * - en el título, pasar el mouse por su botón prende la fiesta en la mesa de fondo y cambia la música;
 * - al entrar, la cortina anuncia "Noche brava", la escena se llena (reflectores, papel picado, foquitos, gorro del
 *   sapo) y suena la cumbia brava del barrio;
 * - el HUD y La Cantina se visten de fiesta y un "¡SAPO!" tira confeti;
 * - al volver al título, todo vuelve a la cantina de siempre.
 */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1600, height: 900 });
  await skipTutorial(page);
  await page.addInitScript((data) => localStorage.setItem('sapo.records.v1', JSON.stringify(data)), VETERAN);
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await waitFor(page, () => window.__SAPO_TEST__?.ready === true);
  await waitScreen(page, 'title');
  await page.waitForTimeout(1300);

  // Antes de tocar nada, la cantina de siempre.
  let now = await party(page);
  if (now.active || now.hat || now.music.genre === 'brava') throw new Error('La fiesta está prendida en el título');

  // Vista previa en el título.
  await page.locator('.title__brava').hover();
  await page.waitForTimeout(900);
  now = await party(page);
  if (!now.active || !now.hat || now.music.genre !== 'brava') {
    throw new Error(`Pasar el mouse por la Noche brava no prendió la fiesta: ${JSON.stringify(now)}`);
  }
  if (!(await page.locator('.screen--title.is-brava-preview').count())) throw new Error('El título no cambió de color');
  await page.screenshot({ path: `${ARTIFACTS}13-titulo-vista-previa.png` });
  await page.mouse.move(1500, 120);
  await page.waitForTimeout(500);
  now = await party(page);
  if (now.active || now.music.genre === 'brava') throw new Error('Al salir del botón, la fiesta siguió prendida');

  // Entrar: la cortina anuncia la Noche brava.
  await page.locator('.title__brava').click();
  await page.waitForTimeout(950);
  const kicker = await page.locator('.curtain__kicker').textContent();
  if (!kicker?.includes('Noche brava')) throw new Error(`La tarjeta del barrio no anuncia la Noche brava: ${kicker}`);
  if ((await page.locator('.curtain').getAttribute('data-stakes')) !== 'brava') {
    throw new Error('La cortina no se vistió de fiesta');
  }
  await page.screenshot({ path: `${ARTIFACTS}13-tarjeta-brava.png` });
  await waitScreen(page, 'table');
  await page.mouse.move(800, 480);
  await page.waitForTimeout(1400);
  now = await party(page);
  if (!now.active || !now.hat || !now.brava) throw new Error(`La mesa no está de fiesta: ${JSON.stringify(now)}`);
  if (now.music.genre !== 'brava' || now.music.bpm !== 108) {
    throw new Error(`No suena la cumbia brava del Rímac: ${JSON.stringify(now.music)}`);
  }
  if ((await stakes(page)) !== 'brava') throw new Error('La interfaz no sabe que es Noche brava');
  if (!(await pseudo(page, '.hud__panel--table', '::after')).includes('Noche brava')) {
    throw new Error('El HUD no lleva el sticker de la Noche brava');
  }
  const run = await state(page);
  if (run.stakes !== 'brava' || run.table.target !== 600) throw new Error('La regla cambió: objetivo distinto de 600');
  await checkOverflow(page, 'mesa de la Noche brava');
  await page.screenshot({ path: `${ARTIFACTS}13-mesa-brava.png` });

  // Un "¡SAPO!" tira confeti además de la lluvia de monedas.
  await shoot(page, 'throwAtMouth', 0);
  await page.waitForTimeout(250);
  now = await party(page);
  if (now.confetti < 40) throw new Error(`El "¡SAPO!" de la Noche brava no tiró confeti (${now.confetti})`);
  await page.screenshot({ path: `${ARTIFACTS}13-confeti.png` });

  // La Cantina de fiesta.
  let current = await state(page);
  let guard = 0;
  while (current.phase === 'playing' && guard++ < 8) current = await shoot(page, 'throwAtMouth', 0);
  if (current.phase !== 'tableCleared') throw new Error('No se ganó la primera mesa brava');
  await collectReceipt(page);
  await waitScreen(page, 'cantina');
  await page.waitForTimeout(1400);
  if ((await stakes(page)) !== 'brava') throw new Error('La Cantina perdió la ropa de fiesta');
  if (!(await pseudo(page, '.cantina__sign', '::after')).includes('Brava')) {
    throw new Error('El letrero de La Cantina no dice Brava');
  }
  await checkOverflow(page, 'La Cantina brava');
  await page.screenshot({ path: `${ARTIFACTS}13-cantina-brava.png` });

  // De vuelta al título, la cantina de siempre.
  await page.evaluate(() => window.__SAPO_TEST__.goTitle());
  await waitScreen(page, 'title');
  await page.waitForTimeout(700);
  now = await party(page);
  if (now.active || now.hat || now.music.genre === 'brava' || (await stakes(page)) !== 'normal') {
    throw new Error(`Al volver al título la fiesta siguió: ${JSON.stringify(now)}`);
  }
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
  await page.close();
};
