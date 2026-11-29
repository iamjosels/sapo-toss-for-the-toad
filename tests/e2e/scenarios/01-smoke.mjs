import { ARTIFACTS, newPage } from '../harness.mjs';

export default async ({ browser, url }) => {
  const { page, errors } = await newPage(browser);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${ARTIFACTS}01-smoke.png` });
  const hasCanvas = await page.locator('#scene').count();
  if (hasCanvas !== 1) throw new Error('No se encontró el canvas de la escena');
  if (errors.length) throw new Error(`Errores de consola:\n${errors.join('\n')}`);
};
