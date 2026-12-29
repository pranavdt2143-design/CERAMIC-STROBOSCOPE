import { GAME_STATES } from '../core/config.js';

/**
 * Tracks the high-level game state and shared session data (e.g. score, lives).
 */
export class GameStateManager {
  constructor(eventBus = null) {
    this.events = eventBus;
    this._current = GAME_STATES.BOOT;
    this._previous = null;

    this.data = {
      score: 0,
      highScore: 0,
    };
  }

  get current() {
    return this._current;
  }

  get previous() {
    return this._previous;
  }

  is(state) {
    return this._current === state;
  }

  setState(nextState) {
    if (this._current === nextState) return;
    this._previous = this._current;
    this._current = nextState;
    this.events?.emit('state:change', {
      from: this._previous,
      to: this._current,
    });
  }

  set(key, value) {
    const previous = this.data[key];
    this.data[key] = value;
    this.events?.emit('data:change', { key, value, previous });
  }

  get(key, fallback = undefined) {
    return key in this.data ? this.data[key] : fallback;
  }

  resetSession() {
    this.set('score', 0);
  }
}
