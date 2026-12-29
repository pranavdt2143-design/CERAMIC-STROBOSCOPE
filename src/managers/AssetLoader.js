/**
 * Asynchronous asset loader for images, audio, and JSON data with caching and progress reporting.
 */
export class AssetLoader {
  constructor() {
    this.images = new Map();
    this.audio = new Map();
    this.json = new Map();
    this.loadedCount = 0;
    this.totalCount = 0;
    this.progress = 1;
  }

  /**
   * Loads a manifest of assets:
   * {
   *   images: { key: 'path/to/image.png' },
   *   audio:  { key: 'path/to/sound.mp3' },
   *   json:   { key: 'path/to/data.json' }
   * }
   */
  async loadManifest(manifest = {}, onProgress = null) {
    const entries = [];

    for (const [key, src] of Object.entries(manifest.images ?? {})) {
      entries.push({ type: 'image', key, src });
    }
    for (const [key, src] of Object.entries(manifest.audio ?? {})) {
      entries.push({ type: 'audio', key, src });
    }
    for (const [key, src] of Object.entries(manifest.json ?? {})) {
      entries.push({ type: 'json', key, src });
    }

    this.loadedCount = 0;
    this.totalCount = entries.length;
    this.progress = entries.length === 0 ? 1 : 0;

    if (entries.length === 0) {
      if (onProgress) onProgress(1, 0, 0);
      return;
    }

    const report = () => {
      this.loadedCount += 1;
      this.progress = this.loadedCount / this.totalCount;
      if (onProgress) {
        onProgress(this.progress, this.loadedCount, this.totalCount);
      }
    };

    const tasks = entries.map(async (entry) => {
      try {
        if (entry.type === 'image') {
          await this.loadImage(entry.key, entry.src);
        } else if (entry.type === 'audio') {
          await this.loadAudio(entry.key, entry.src);
        } else if (entry.type === 'json') {
          await this.loadJSON(entry.key, entry.src);
        }
      } finally {
        report();
      }
    });

    await Promise.all(tasks);
  }

  loadImage(key, src) {
    if (this.images.has(key)) {
      return Promise.resolve(this.images.get(key));
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.images.set(key, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }

  loadAudio(key, src) {
    if (this.audio.has(key)) {
      return Promise.resolve(this.audio.get(key));
    }

    return new Promise((resolve, reject) => {
      const audio = new Audio();
      const onReady = () => {
        cleanup();
        this.audio.set(key, audio);
        resolve(audio);
      };
      const onError = () => {
        cleanup();
        reject(new Error(`Failed to load audio: ${src}`));
      };
      const cleanup = () => {
        audio.removeEventListener('canplaythrough', onReady);
        audio.removeEventListener('error', onError);
      };

      audio.addEventListener('canplaythrough', onReady, { once: true });
      audio.addEventListener('error', onError, { once: true });
      audio.src = src;
      audio.load();
    });
  }

  async loadJSON(key, src) {
    if (this.json.has(key)) {
      return this.json.get(key);
    }

    const response = await fetch(src);
    if (!response.ok) {
      throw new Error(`Failed to load JSON (${response.status}): ${src}`);
    }
    const data = await response.json();
    this.json.set(key, data);
    return data;
  }

  getImage(key) {
    return this.images.get(key) ?? null;
  }

  getAudio(key) {
    return this.audio.get(key) ?? null;
  }

  getJSON(key) {
    return this.json.get(key) ?? null;
  }

  clear() {
    this.images.clear();
    this.audio.clear();
    this.json.clear();
    this.loadedCount = 0;
    this.totalCount = 0;
    this.progress = 1;
  }
}
