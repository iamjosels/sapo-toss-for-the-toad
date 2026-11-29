import '@fontsource/anton';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/inter-tight';
import './styles/base.css';
import './styles/ui.css';
import './styles/screens.css';
import './styles/brava.css';
import { bootstrap } from './game/bootstrap';

bootstrap().catch((error: unknown) => {
  console.error('[¡SAPO!] No se pudo iniciar el juego', error);
  const ui = document.getElementById('ui');
  if (ui) ui.textContent = 'No se pudo iniciar el juego. Revisa que tu navegador tenga WebGL activado.';
});
