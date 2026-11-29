import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { ARTIFACTS, newPage } from '../harness.mjs';

const FPS = 30;
const FRAME_MS = 1000 / FPS;

/**
 * El evento "¡SAPO!" cuadro a cuadro: el loop del juego y las animaciones CSS avanzan exactamente 1/30 s por
 * captura, así el video sale fluido aunque Chrome renderice por software. Sirve para el tráiler y la presentación.
 */
export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser, { width: 1280, height: 720 });
  await page.goto(`${url}?seed=3`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__SAPO_TEST__?.ready === true);
  await page.evaluate(() => window.__SAPO_TEST__.play(3));
  await page.waitForFunction(() => window.__SAPO_TEST__.screen() === 'table');
  await page.evaluate(() => window.__SAPO_TEST__.setPixelScale(2));
  await page.mouse.move(640, 300);
  await page.waitForTimeout(600);

  const frames = `${ARTIFACTS}frames/`;
  if (existsSync(frames)) rmSync(frames, { recursive: true });
  mkdirSync(frames, { recursive: true });

  await page.evaluate(() => window.__SAPO_TEST__.manual());
  let index = 0;
  const capture = async (count) => {
    for (let i = 0; i < count; i++) {
      await page.evaluate((ms) => window.__SAPO_TEST__.advance(ms), FRAME_MS);
      await page.screenshot({ path: `${frames}${String(index++).padStart(4, '0')}.png` });
    }
  };
  await capture(12);
  const thrown = await page.evaluate(() => window.__SAPO_TEST__.throwAtMouth(0));
  if (!thrown) throw new Error('No se pudo lanzar a la boca');
  let sapoFrame = -1;
  for (let i = 0; i < 66; i++) {
    await capture(1);
    if (sapoFrame < 0) {
      const run = await page.evaluate(() => window.__SAPO_TEST__.state());
      if (run.stats.sapos > 0) sapoFrame = index;
    }
  }
  if (sapoFrame < 0) throw new Error('El "¡SAPO!" no ocurrió durante la grabación');

  // Capturas sueltas del clímax para el GDD.
  const climax = `${frames}${String(Math.min(index - 1, sapoFrame + 8)).padStart(4, '0')}.png`;
  execFileSync('cp', [climax, `${ARTIFACTS}05-sapo-climax.png`]);
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-framerate',
    String(FPS),
    '-i',
    `${frames}%04d.png`,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '18',
    '-preset',
    'veryfast',
    `${ARTIFACTS}05-evento-sapo.mp4`,
  ]);
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
