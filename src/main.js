import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import './style.css';
import { Game } from './Game.js';

async function boot() {
  // carrega a fonte antes de pintar as placas de madeira do mundo 3D
  try {
    await Promise.race([
      Promise.all([document.fonts.load('600 48px Fredoka'), document.fonts.load('400 16px Fredoka')]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* segue com a fonte reserva */
  }

  try {
    const game = new Game(document.getElementById('game'), document.getElementById('ui'));
    game.start();
    window.sitio = game; // para explorar pelo console do navegador
  } catch (err) {
    console.error(err);
    document.getElementById('ui').innerHTML = `
      <div class="welcome"><div class="card welcome-card">
        <h1>Ops!</h1>
        <p>Não deu para abrir o 3D neste navegador. Tente o Chrome, Edge ou Firefox atualizados,
        com aceleração de hardware ligada.</p>
      </div></div>`;
  }
}

boot();
