'use strict';
// AI Crossover details: the #piece= dialog, comparison, downloads and prompt.
document.addEventListener('alpine:init', () => {
  const Alpine = window.Alpine;
  const Animart = window.Animart;
  const EASING = 'cubic-bezier(.22,1,.36,1)';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function pieceFromHash() {
    const match = location.hash.match(/^#piece=(.+)$/);
    try {
      return match ? decodeURIComponent(match[1]) : null;
    } catch {
      return null;
    }
  }

  Alpine.data('crossoverDetail', () => ({
    record: null,
    mode: 'both',
    reveal: 50,
    launcher: null,
    wipePointer: null,
    wipeBroken: false,

    init() {
      this.$watch('$store.catalogue.status', status => { if (status === 'ready') this.sync(); });
      window.addEventListener('hashchange', () => this.sync());
      window.addEventListener('popstate', () => this.sync());
      this.$root.addEventListener('cancel', event => {
        event.preventDefault();
        this.close();
      });
      this.$root.addEventListener('close', () => this.restoreFocus());
      this.$root.addEventListener('click', event => {
        if (event.target !== this.$root) return;
        const rect = this.$root.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) this.close();
      });
    },

    sync() {
      const id = pieceFromHash();
      const record = this.$store.catalogue.records.find(item => item.id === id);
      if (!record) {
        if (this.$root.open) this.$root.close();
        return;
      }
      if (this.$root.open && this.record?.id === record.id) return;
      if (!this.$root.open) this.launcher = document.activeElement;
      this.record = record;
      this.mode = 'both';
      this.reveal = 50;
      this.wipeBroken = false;
      if (!this.$root.open) this.$root.showModal();
      this.$nextTick(() => { this.$root.scrollTop = 0; });
    },

    close() {
      history.replaceState(null, '', location.pathname + location.search + '#collection');
      this.$root.close();
    },

    restoreFocus() {
      const href = this.launcher?.getAttribute?.('href');
      const target = this.launcher?.isConnected ? this.launcher
        : href ? [...document.querySelectorAll('#pieces a')].find(link => link.getAttribute('href') === href) : null;
      (target || document.querySelector('#search'))?.focus({preventScroll: true});
    },

    get hasOriginal() { return Boolean(this.record?.artwork.preview); },
    get subtitle() { return `${Animart.crossover.creator(this.record)} × ${this.record.artwork.artist}`; },
    get animeLinks() {
      const anime = this.record.anime;
      if (anime.films) return anime.films.map(film => ({label: film.title, url: film.url}));
      return [{label: 'Explore the anime', url: anime.anidbUrl}, {label: 'Brotherhood on AniDB', url: anime.alternateAnidbUrl}];
    },
    external: url => /^https:\/\//.test(url || ''),

    expandLabel(image) {
      if (this.mode !== 'both') return 'Show both images';
      return image === 'original' ? 'Expand original artwork' : 'Expand AI Crossover';
    },

    // FLIP: measure, switch mode, then animate each image from its previous box.
    setMode(mode) {
      const images = [...this.$refs.comparison.querySelectorAll('img')];
      const before = new Map(images.map(image => {
        image.getAnimations().forEach(animation => animation.cancel());
        return [image, image.getBoundingClientRect()];
      }));
      this.mode = mode;
      this.$nextTick(() => {
        if (reducedMotion.matches || !this.$root.open) return;
        for (const image of images) {
          const from = before.get(image);
          const to = image.getBoundingClientRect();
          if (!to.width || !to.height) continue;
          const scale = from.width ? Math.min(from.width / to.width, from.height / to.height) : .97;
          const x = from.width ? from.x + from.width / 2 - to.x - to.width / 2 : 0;
          const y = from.height ? from.y + from.height / 2 - to.y - to.height / 2 : 0;
          image.animate([
            {transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: from.width ? 1 : 0},
            {transform: 'none', opacity: 1}
          ], {duration: 320, easing: EASING});
        }
      });
    },

    toggleExpanded(image) {
      this.setMode(this.mode === 'both' ? image : 'both');
    },

    // The visible handle is not the native range thumb, so the whole frame maps drags.
    revealAt(clientX) {
      const bounds = this.$refs.wipeInput.getBoundingClientRect();
      if (!bounds.width) return;
      this.reveal = Math.round(Math.max(0, Math.min(100, 100 * (bounds.right - clientX) / bounds.width)));
    },
    wipeDown(event) {
      if (!event.isPrimary || event.button !== 0 || this.wipePointer !== null) return;
      event.preventDefault();
      this.wipePointer = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      this.$refs.wipeInput.focus({preventScroll: true});
      this.revealAt(event.clientX);
    },
    wipeMove(event) {
      if (event.pointerId !== this.wipePointer) return;
      event.preventDefault();
      this.revealAt(event.clientX);
    },
    wipeUp(event) {
      if (event.pointerId !== this.wipePointer) return;
      this.revealAt(event.clientX);
      this.wipePointer = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    },
    wipeCancel() { this.wipePointer = null; },
    get showWipe() { return this.hasOriginal && !this.wipeBroken; }
  }));

  // A native disclosure whose panel is positioned against the viewport.
  Alpine.data('downloadPicker', () => ({
    groups: [{height: 1080, title: 'Full HD · 1080p'}, {height: 2160, title: '4K · 2160p'}],

    init() {
      this.onPointerDown = event => {
        if (this.$root.open && !this.$root.contains(event.target)) this.$root.open = false;
      };
      this.onKeyDown = event => {
        if (event.key !== 'Escape' || !this.$root.open) return;
        event.preventDefault();
        event.stopPropagation();
        this.$root.open = false;
        this.$refs.trigger.focus();
      };
      this.onViewportChange = () => { if (this.$root.open) this.position(); };
      document.addEventListener('pointerdown', this.onPointerDown, true);
      document.addEventListener('keydown', this.onKeyDown, true);
      window.addEventListener('resize', this.onViewportChange);
      document.addEventListener('scroll', this.onViewportChange, true);
      this.$watch('record', () => { this.$root.open = false; });
    },

    destroy() {
      document.removeEventListener('pointerdown', this.onPointerDown, true);
      document.removeEventListener('keydown', this.onKeyDown, true);
      window.removeEventListener('resize', this.onViewportChange);
      document.removeEventListener('scroll', this.onViewportChange, true);
    },

    files(height) { return this.record.downloads.filter(file => file.height === height); },
    fileLabel: file => file.label.startsWith('Optimized') ? (file.format === 'png' ? 'Optimized PNG' : 'Optimized WebP') : 'Uncompressed PNG',
    fileSize: file => `${(file.bytes / 1000000).toFixed(2)} MB`,
    get triggerLabel() { return `Download options for ${Animart.crossover.label(this.record)}`; },

    toggled() {
      if (!this.$root.open) return;
      document.querySelectorAll('.download-picker[open]').forEach(other => { if (other !== this.$root) other.open = false; });
      this.position();
    },

    position() {
      const panel = this.$refs.panel;
      const trigger = this.$refs.trigger.getBoundingClientRect();
      const gap = 8;
      const width = Math.min(360, innerWidth - 24);
      panel.style.width = width + 'px';
      panel.style.left = Math.max(12, Math.min(trigger.right - width, innerWidth - width - 12)) + 'px';
      const below = innerHeight - trigger.bottom - gap - 12;
      const above = trigger.top - gap - 12;
      const openAbove = below < 240 && above > below;
      panel.style.maxHeight = Math.max(80, openAbove ? above : below) + 'px';
      panel.style.top = openAbove ? 'auto' : (trigger.bottom + gap) + 'px';
      panel.style.bottom = openAbove ? (innerHeight - trigger.top + gap) + 'px' : 'auto';
    },

    // Records the request without delaying the native download.
    requested(file) {
      Animart.capture('crossover_download_requested', {
        crossover_id: this.record.id,
        crossover_title: Animart.crossover.label(this.record),
        file_variant: file.label,
        file_path: file.path,
        resolution_height: file.height,
        optimized: file.label.startsWith('Optimized')
      });
    }
  }));

  Alpine.data('promptDisclosure', () => ({
    status: 'loading',
    text: '',
    note: '',
    expanded: false,
    copyStatus: '',
    requestedId: null,

    init() {
      this.load(this.record.id);
      this.$watch('record', record => { if (record) this.load(record.id); });
    },

    async load(id) {
      this.requestedId = id;
      this.status = 'loading';
      this.expanded = false;
      this.copyStatus = '';
      const prompts = await Animart.loadPrompts();
      if (this.requestedId !== id) return;
      if (!prompts) {
        this.status = 'error';
        return;
      }
      const entry = prompts[id];
      this.text = typeof entry?.text === 'string' ? entry.text.trim() : '';
      this.note = entry?.note || '';
      this.status = this.text ? 'ready' : 'missing';
    },

    async copy() {
      try {
        await Animart.copyText(this.text);
        this.copyStatus = 'Prompt copied.';
      } catch {
        this.copyStatus = 'Copy unavailable. Select the prompt text above to copy it.';
      }
    }
  }));
});
