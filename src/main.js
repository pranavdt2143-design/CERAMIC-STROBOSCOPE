import { Engine } from './core/Engine.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { PlayScene } from './scenes/PlayScene.js';

// Register game assets here as you add images, audio, or JSON files.
const ASSET_MANIFEST = {
  images: {},
  audio: {},
  json: {},
};

const canvas = document.getElementById('game-canvas');
const engine = new Engine(canvas);

engine.scenes
  .register('boot', new BootScene(engine, ASSET_MANIFEST))
  .register('menu', new MenuScene(engine))
  .register('play', new PlayScene(engine));

// Expose engine for convenient debugging in DevTools.
window.__GAME_ENGINE__ = engine;

engine.start('boot');
