// Ejecuta los escenarios end to end en orden. Requiere `npm run build` previo.
import { readdirSync } from 'node:fs';
import { ensureArtifacts, launchBrowser, startPreview } from './harness.mjs';

const scenarios = readdirSync(new URL('./scenarios/', import.meta.url))
  .filter((f) => f.endsWith('.mjs'))
  .sort();

ensureArtifacts();
const server = await startPreview();
const browser = await launchBrowser();
let failed = 0;
try {
  for (const file of scenarios) {
    const mod = await import(`./scenarios/${file}`);
    const started = Date.now();
    try {
      await mod.default({ browser, url: server.url });
      console.log(`✔ ${file} (${Date.now() - started} ms)`);
    } catch (error) {
      failed++;
      console.error(`✘ ${file}\n  ${error?.stack ?? error}`);
    } finally {
      // Cada página abre su propio contexto. Si quedan abiertas siguen dibujando la mesa y le quitan CPU al escenario
      // siguiente, que entonces mide física lenta o pierde tiempos que no son del juego.
      await Promise.all(browser.contexts().map((context) => context.close()));
    }
  }
} finally {
  await browser.close();
  server.stop();
}
if (failed) {
  console.error(`${failed} escenario(s) fallaron`);
  process.exit(1);
}
console.log('Todas las pruebas end to end pasaron');
