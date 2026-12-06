'use strict';
// The collection: filters, Grid/List/Slider views, paging and shareable URL state.
document.addEventListener('alpine:init', () => {
  const Animart = window.Animart;
  const EASING = 'cubic-bezier(.22,1,.36,1)';
  const phone = matchMedia('(max-width: 767px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const plainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

  window.Alpine.data('gallery', () => ({
    filters: {q: '', anime: '', artist: '', artwork: ''},
    options: {anime: [], artist: [], artwork: []},
    filtered: [],
    view: 'grid',
    pages: {grid: {page: 1, size: 6}, list: {page: 1, size: 4}},
    sliderPage: 1,
    filtersOpen: false,
    moreFiltersOpen: false,
    pageSizes: Animart.PAGE_SIZES,
    lastLocation: '',
    scrollFrame: 0,
    searchTimer: 0,
    pendingSearch: '',
    baseTitle: document.title,

    init() {
      this.$watch('$store.catalogue.status', status => { if (status === 'ready') this.start(); });
      window.addEventListener('popstate', () => this.restoreFromHistory());
      // Deliberate input interrupts a guided scroll immediately.
      for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
        window.addEventListener(type, () => this.cancelGuidedScroll(), {passive: true});
      }
      reducedMotion.addEventListener('change', () => {
        if (!reducedMotion.matches) return;
        if (this.scrollFrame) {
          this.cancelGuidedScroll();
          this.$refs.heading.scrollIntoView({behavior: 'instant', block: 'start'});
        }
        this.$refs.pieces.getAnimations({subtree: true}).forEach(animation => animation.cancel());
        this.$refs.pieces.querySelectorAll('.slide-outgoing').forEach(image => image.remove());
      });
    },

    start() {
      this.options = Animart.filterOptions(this.records);
      this.readLocation();
      this.applyFilters({resetPages: false, updateURL: false});
      this.writeLocation();
    },

    get status() { return this.$store.catalogue.status; },
    get records() { return this.$store.catalogue.records; },
    get hasFilters() { return Animart.FILTERS.some(name => this.filters[name]); },
    get pageState() { return this.pages[this.view]; },
    get totalPages() { return Math.max(1, Math.ceil(this.filtered.length / this.pages.grid.size)); },
    get pageNumbers() { return Animart.paginationPages(this.totalPages, this.pages.grid.page); },
    get gridItems() {
      const {page, size} = this.pages.grid;
      return this.filtered.slice((page - 1) * size, page * size);
    },
    get listItems() { return this.filtered.slice(0, this.pages.list.page * this.pages.list.size); },
    get slide() { return this.filtered[this.sliderPage - 1] || null; },
    get countText() {
      if (this.status === 'error') return 'Collection unavailable';
      if (this.status !== 'ready') return 'Loading the collection…';
      return `${this.filtered.length} of ${this.records.length} AI Crossovers`;
    },
    get rangeText() {
      const state = this.pageState;
      if (!state || !this.filtered.length) return '';
      const start = this.view === 'list' ? 0 : (state.page - 1) * state.size;
      const end = Math.min(state.page * state.size, this.filtered.length);
      return `Showing ${start + 1}–${end} of ${this.filtered.length} AI Crossovers`;
    },
    get listShown() { return Math.min(this.listItems.length, this.filtered.length); },
    get listComplete() { return this.listShown >= this.filtered.length; },
    get listProgress() {
      return this.listComplete ? `All ${this.filtered.length} AI Crossovers shown`
        : `${this.listShown} of ${this.filtered.length} AI Crossovers shown`;
    },
    get loadMoreLabel() {
      return `Load ${Math.min(this.pages.list.size, this.filtered.length - this.listShown)} more AI Crossovers`;
    },
    get documentTitle() {
      return this.view === 'grid' && this.filtered.length && this.totalPages > 1
        ? `The collection (page ${this.pages.grid.page} of ${this.totalPages}) — Animart` : this.baseTitle;
    },

    readLocation() {
      const state = Animart.parseGalleryLocation(location.search);
      this.filters = Animart.readFilters(location.search);
      if (this.hasFilters) {
        this.filtersOpen = true;
        if (this.filters.artist || this.filters.artwork) this.moreFiltersOpen = true;
      }
      this.view = state.view;
      if (state.view === 'slider') this.sliderPage = state.page;
      else Object.assign(this.pages[state.view], {page: state.page, size: state.size});
    },

    writeLocation(push = false) {
      const url = Animart.galleryUrl(location.href, {
        filters: this.filters,
        view: this.view,
        page: this.view === 'slider' ? this.sliderPage : this.pageState.page,
        size: this.pageState?.size
      });
      if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url);
      this.lastLocation = Animart.galleryKey(location.search);
    },

    restoreFromHistory() {
      // Hash-only detail navigation keeps the loaded entries and focus untouched.
      if (this.status !== 'ready' || Animart.galleryKey(location.search) === this.lastLocation) return;
      this.cancelGuidedScroll();
      this.readLocation();
      this.applyFilters({resetPages: false, updateURL: false});
      this.writeLocation();
      if (!location.hash.startsWith('#piece=')) this.$nextTick(() => this.scrollToStart());
    },

    applyFilters({resetPages = true, updateURL = true} = {}) {
      if (resetPages) {
        this.pages.grid.page = 1;
        this.pages.list.page = 1;
        this.sliderPage = 1;
      }
      this.filtered = Animart.filterRecords(this.records, this.filters);
      const pageCount = size => Math.max(1, Math.ceil(this.filtered.length / size));
      this.pages.grid.page = Math.min(this.pages.grid.page, pageCount(this.pages.grid.size));
      this.pages.list.page = Math.min(this.pages.list.page, pageCount(this.pages.list.size));
      this.sliderPage = Math.min(this.sliderPage, Math.max(1, this.filtered.length));
      if (updateURL) this.writeLocation();
    },

    clearFilters(focusSearch = false) {
      this.filters = {q: '', anime: '', artist: '', artwork: ''};
      this.applyFilters();
      if (focusSearch) {
        this.filtersOpen = true;
        this.$nextTick(() => this.$refs.search.focus());
      }
    },

    onSearchInput(event) {
      this.applyFilters();
      clearTimeout(this.searchTimer);
      this.pendingSearch = event.isComposing ? '' : this.filters.q.trim();
      if (this.pendingSearch) this.searchTimer = setTimeout(() => this.captureSearch(), 1000);
    },

    captureSearch() {
      clearTimeout(this.searchTimer);
      if (this.pendingSearch && this.pendingSearch === this.filters.q.trim()) {
        Animart.capture('gallery_searched', {search_term: this.pendingSearch, result_count: this.filtered.length});
      }
      this.pendingSearch = '';
    },

    onFilterChange(name) {
      this.applyFilters();
      const value = this.filters[name];
      if (value) {
        Animart.capture('gallery_filter_selected', {filter_type: name, filter_value: value, result_count: this.filtered.length});
      }
    },

    setView(view) {
      if (view === this.view) return;
      this.view = view;
      this.writeLocation(true);
    },

    changePageSize(value) {
      const size = Number(value);
      const state = this.pageState;
      if (!state || !Animart.PAGE_SIZES.includes(size)) return;
      state.size = size;
      state.page = 1;
      this.writeLocation(true);
      this.$nextTick(() => this.scrollToStart());
    },

    pageHref(page) {
      const url = Animart.galleryUrl(location.href, {filters: this.filters, view: 'grid', page, size: this.pages.grid.size});
      url.hash = 'collection-title';
      return url.pathname + url.search + url.hash;
    },

    goToPage(event, page) {
      if (!plainClick(event)) return;
      event.preventDefault();
      if (page === this.pages.grid.page) return;
      this.pages.grid.page = page;
      history.pushState(null, '', event.currentTarget.href);
      this.lastLocation = Animart.galleryKey(location.search);
      this.$nextTick(() => this.scrollToStart());
    },

    goToTop(event) {
      if (!plainClick(event)) return;
      event.preventDefault();
      this.scrollToHeading();
    },

    loadMore() {
      const shown = this.listShown;
      if (shown >= this.filtered.length) return;
      this.pages.list.page++;
      this.writeLocation();
      this.$nextTick(() => {
        const entries = [...this.$refs.pieces.querySelectorAll('[data-list-entry]')].slice(shown);
        entries[0]?.querySelector('h3 a')?.focus({preventScroll: true});
        if (reducedMotion.matches) return;
        entries.forEach((entry, index) => entry.animate([
          {opacity: .35, transform: 'translateY(16px)', clipPath: 'inset(0 0 10% 0)'},
          {opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 0)'}
        ], {duration: 650, delay: Math.min(index * 70, 350), easing: EASING, fill: 'backwards'}));
      });
    },

    changeSlide(direction) {
      const count = this.filtered.length;
      if (count < 2) return;
      const current = this.$refs.slideImage;
      let outgoing = null;
      if (current && !current.hidden && current.currentSrc && !reducedMotion.matches) {
        // Keep the previous print visible until the new image is ready; never delay controls.
        outgoing = Object.assign(new Image(), {src: current.currentSrc, alt: '', className: 'slide-outgoing pointer-events-none absolute inset-0 h-full w-full object-contain'});
        outgoing.setAttribute('aria-hidden', 'true');
        current.after(outgoing);
      }
      this.sliderPage = (this.sliderPage - 1 + direction + count) % count + 1;
      this.writeLocation();
      if (!outgoing) return;
      this.$nextTick(() => {
        current.decode().then(() => {
          if (!current.isConnected || reducedMotion.matches) return;
          return outgoing.animate([
            {clipPath: 'inset(0 0 0 0)'},
            {clipPath: direction > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)'}
          ], {duration: 420, easing: EASING}).finished.catch(() => {});
        }).catch(() => {}).finally(() => outgoing.remove());
      });
    },

    slideKey(event) {
      if (phone.matches || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      document.getElementById(direction > 0 ? 'next' : 'previous')?.focus();
      this.changeSlide(direction);
    },

    cancelGuidedScroll() {
      cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = 0;
    },

    scrollToHeading() {
      this.cancelGuidedScroll();
      const heading = this.$refs.heading;
      heading.focus({preventScroll: true});
      const margin = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
      const maximum = Math.max(0, document.documentElement.scrollHeight - innerHeight);
      const destination = Math.min(maximum, Math.max(0, scrollY + heading.getBoundingClientRect().top - margin));
      const origin = scrollY;
      const distance = destination - origin;
      if (reducedMotion.matches || Math.abs(distance) < 1) {
        scrollTo({top: destination, behavior: 'instant'});
        return;
      }
      const started = performance.now();
      const step = now => {
        const progress = Math.min(1, (now - started) / 1100);
        const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
        scrollTo({top: origin + distance * eased, behavior: 'instant'});
        this.scrollFrame = progress < 1 ? requestAnimationFrame(step) : 0;
      };
      this.scrollFrame = requestAnimationFrame(step);
    },

    scrollToStart() {
      if (this.view === 'grid') return this.scrollToHeading();
      this.$refs.pieces.querySelector('h3 a')?.focus({preventScroll: true});
      this.$refs.pieces.scrollIntoView({behavior: 'instant', block: 'start'});
    }
  }));
});
