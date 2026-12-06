'use strict';
// Shared Alpine store, helpers and directives. Components register on alpine:init.
(function () {
  const Animart = window.Animart;
  const SITE_BUILD = '2026.12.0';

  const crossover = {
    href: record => `#piece=${encodeURIComponent(record.id)}`,
    label: record => `${record.anime.name} × ${record.artwork.title}`,
    alt: record => `${record.anime.name} AI Crossover inspired by ${record.artwork.title}`,
    creator: record => record.anime.creator || record.anime.mangaCreator,
    mangaCredit: record => `${record.anime.creator ? 'Directed by' : 'Manga by'} ${record.anime.creator || record.anime.mangaCreator}`,
    artistCredit: record => `After ${record.artwork.artist}${record.artwork.year ? ` · ${record.artwork.year}` : ''}`,
    fileUrl: Animart.fileUrl
  };
  Animart.crossover = crossover;

  document.addEventListener('alpine:init', () => {
    const Alpine = window.Alpine;

    Alpine.store('catalogue', {
      status: 'loading',
      records: [],
      featured: null,
      init() { this.load(); },
      async load() {
        this.status = 'loading';
        try {
          const {records, featured} = await Animart.loadCatalogue();
          this.records = Animart.sortRecords(records);
          this.featured = featured;
          this.status = 'ready';
        } catch (error) {
          console.error('Unable to load collection:', error);
          this.status = 'error';
        }
      }
    });

    Alpine.magic('crossover', () => crossover);

    // Paired title markup shared by the gallery views, featured entry and dialog.
    Alpine.directive('crossover-title', (el, {expression}, {evaluateLater, effect}) => {
      const getRecord = evaluateLater(expression);
      effect(() => getRecord(record => {
        if (!record) return el.replaceChildren();
        const part = (className, text) => Object.assign(document.createElement('span'), {className, textContent: text});
        el.replaceChildren(part('title-anime', record.anime.name), ' ', part('title-cross', '×'), ' ',
          part('title-art', record.artwork.title));
      }));
    });

    // Responsive AI Crossover image. Modifiers: large (detail/slider sizes), list, priority, eager.
    Alpine.directive('crossover-image', (el, {expression, modifiers}, {evaluateLater, effect, cleanup}) => {
      const getRecord = evaluateLater(expression);
      const large = modifiers.includes('large') || modifiers.includes('priority');
      el.decoding = 'async';
      el.loading = large || modifiers.includes('eager') ? 'eager' : 'lazy';
      el.width = 1920;
      el.height = 1080;
      if (modifiers.includes('priority')) el.setAttribute('fetchpriority', 'high');
      el.sizes = large ? Animart.featuredSizes : modifiers.includes('list') ? Animart.listSizes : Animart.gridSizes;
      let fallback = null;
      const showFallback = () => {
        if (fallback || !el.getAttribute('src')) return;
        // A failed preview leaves the surrounding link and text usable.
        fallback = Object.assign(document.createElement('span'), {
          className: 'image-unavailable', textContent: `Preview unavailable: ${el.alt}`
        });
        el.hidden = true;
        el.after(fallback);
      };
      el.addEventListener('error', showFallback);
      cleanup(() => el.removeEventListener('error', showFallback));
      effect(() => getRecord(record => {
        fallback?.remove();
        fallback = null;
        el.hidden = false;
        if (!record) return;
        el.alt = crossover.alt(record);
        el.srcset = Animart.srcset(record);
        el.src = encodeURI(large ? record.webImage.large.path : record.preview);
      }));
    });

    Alpine.data('collectionUpdate', () => ({
      build: `Build ${SITE_BUILD}`,
      get ready() { return this.$store.catalogue.status === 'ready'; },
      get stats() { return Animart.collectionStats(this.$store.catalogue.records); },
      get totals() {
        const {crossovers, artists, anime} = this.stats;
        return `${crossovers} AI Crossovers · ${artists} original artists · ${anime} anime`;
      }
    }));
  });
})();
