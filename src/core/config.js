export const CONFIG = Object.freeze({
  // Logical (virtual) resolution the game renders into.
  VIRTUAL_WIDTH: 1280,
  VIRTUAL_HEIGHT: 720,

  // Fixed simulation timestep (60 Hz) and frame delta clamp (in seconds).
  FIXED_STEP: 1 / 60,
  MAX_DELTA: 0.1,

  // Rendering defaults.
  BACKGROUND_COLOR: '#111827',
  IMAGE_SMOOTHING: true,
});

export const GAME_STATES = Object.freeze({
  BOOT: 'BOOT',
  LOADING: 'LOADING',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
});
