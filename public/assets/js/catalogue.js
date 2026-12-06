'use strict';
// Data loading and shared helpers. Loaded in the head so the featured image
// is chosen and preloaded before the components start.
(function (root) {
  const Animart = root.Animart = root.Animart || {};

  Animart.featuredSizes = '(max-width: 767px) 100vw, (max-width: 991px) calc(100vw - 48px), 70vw';
  Animart.gridSizes = '(max-width: 767px) 100vw, calc(50vw - 60px)';
  Animart.listSizes = '(max-width: 767px) 100vw, (max-width: 991px) 36vw, 30vw';

  Animart.fileUrl = path => /^https:\/\//.test(path) ? path : encodeURI(path);
  Animart.srcset = record => [
    `${encodeURI(record.preview)} 640w`,
    `${encodeURI(record.webImage.medium.path)} ${record.webImage.medium.width}w`,
    `${encodeURI(record.webImage.large.path)} ${record.webImage.large.width}w`
  ].join(', ');

  function randomIndex(length) {
    if (!root.crypto || typeof root.crypto.getRandomValues !== 'function') {
      return Math.floor(Math.random() * length);
    }
    const value = new Uint32Array(1);
    // Discard the incomplete final bucket to avoid modulo bias.
    const limit = Math.floor(0x100000000 / length) * length;
    do {
      root.crypto.getRandomValues(value);
    } while (value[0] >= limit);
    return value[0] % length;
  }

  let catalogueRequest;
  Animart.loadCatalogue = function loadCatalogue() {
    if (!catalogueRequest) {
      catalogueRequest = fetch('data/wallpapers.json').then(response => {
        if (!response.ok) throw Error('Catalogue unavailable');
        return response.json();
      }).then(records => {
        if (!Array.isArray(records) || !records.length) throw Error('Catalogue empty');
        const featured = records[randomIndex(records.length)];
        const preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'image';
        preload.type = 'image/webp';
        preload.setAttribute('imagesrcset', Animart.srcset(featured));
        preload.setAttribute('imagesizes', Animart.featuredSizes);
        preload.setAttribute('fetchpriority', 'high');
        document.head.append(preload);
        return {records, featured};
      }).catch(error => {
        catalogueRequest = null; // Allow Try again to fetch again.
        throw error;
      });
    }
    return catalogueRequest;
  };

  let promptRequest;
  Animart.loadPrompts = function loadPrompts() {
    if (!promptRequest) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      promptRequest = fetch('data/prompts.json', {signal: controller.signal})
        .then(response => {
          if (!response.ok) throw Error('Prompts unavailable');
          return response.json();
        })
        .catch(() => {
          promptRequest = null;
          return null;
        })
        .finally(() => clearTimeout(timeout));
    }
    return promptRequest;
  };

  Animart.copyText = async function copyText(text) {
    let timer;
    try {
      await Promise.race([
        navigator.clipboard.writeText(text),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Clipboard unavailable')), 1500); })
      ]);
    } finally {
      clearTimeout(timer);
    }
  };

  Animart.capture = function capture(name, properties) {
    // The PostHog snippet queues calls even if a blocker stops the SDK loading.
    const client = root.posthog;
    if (client && client.__loaded && typeof client.capture === 'function') client.capture(name, properties);
  };

  // The gallery owns error reporting; handle an early rejection until it attaches.
  if (typeof document !== 'undefined') Animart.loadCatalogue().catch(() => {});
})(typeof window !== 'undefined' ? window : globalThis);
