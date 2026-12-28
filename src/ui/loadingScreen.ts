// GDD-UI-02, "Loading": the page's own loading screen (`#loading` in index.html), up from the first moment. The page itself lights the first
// lives as the first files arrive; from there a scene's files light the rest. It goes when the scene's first frame is drawn, and comes back
// for a later scene whose files are slow.
import Phaser from 'phaser';
import { LOADING } from '../config/tuning';
import { livesLit } from './livesLit';

function draw(screen: HTMLElement, lit: number): void {
  screen.dataset['by'] = 'game'; // the page's script leaves the lives to this from now on
  screen.querySelectorAll('i').forEach((life, i) => (life.className = i < lit ? 'lit' : i === lit ? 'next' : ''));
  screen.setAttribute('aria-valuenow', String(lit));
}

/** Called last in a scene's `preload`; the screen comes up if its files take longer than `delayMs`, and not at all if it has none to load. */
export function watchLoading(scene: Phaser.Scene, delayMs: number = LOADING.delayMs): void {
  const screen = document.getElementById('loading');
  if (screen === null || scene.load.list.size === 0) return;
  // Still up: the game is opening, the page's own lives lit.
  const from = screen.hidden ? 0 : LOADING.pageLives;
  const show = () => {
    draw(screen, livesLit(scene.load.progress, from));
    screen.hidden = false;
  };
  let timer: number | undefined;
  if (screen.hidden && delayMs > 0) timer = window.setTimeout(show, delayMs);
  else show();
  const onProgress = () => {
    if (!screen.hidden) show();
  };
  scene.load.on(Phaser.Loader.Events.PROGRESS, onProgress);
  // What the scene loads later, behind the game, is not waited for.
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => scene.load.off(Phaser.Loader.Events.PROGRESS, onProgress));
  scene.events.once(Phaser.Scenes.Events.CREATE, () => {
    clearTimeout(timer);
    scene.game.events.once(Phaser.Core.Events.POST_RENDER, () => (screen.hidden = true));
  });
}
