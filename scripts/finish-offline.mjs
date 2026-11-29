// Deja el build offline como un único `sapo-offline.html` y comprueba que no dependa de archivos externos.
import { existsSync, readFileSync, renameSync, statSync } from 'node:fs';

const dir = new URL('../dist-offline/', import.meta.url);
const source = new URL('index.html', dir);
const target = new URL('sapo-offline.html', dir);
if (!existsSync(source)) throw new Error('No se encontró dist-offline/index.html. Corre primero el build offline.');
renameSync(source, target);
const html = readFileSync(target, 'utf8');
const external = [...html.matchAll(/(?:src|href)="(?!data:|#|https?:)([^"]+)"/g)].map((m) => m[1]);
if (external.length > 0) throw new Error(`El HTML offline todavía depende de archivos: ${external.join(', ')}`);
const size = statSync(target).size / 1024 / 1024;
console.log(`sapo-offline.html listo (${size.toFixed(2)} MB, sin dependencias externas)`);
