'use strict';
// Pure gallery rules shared by the components and the Node tests.
(function (root) {
  const Animart = root.Animart = root.Animart || {};

  const PAGE_SIZES = [4, 6, 8, 10, 12];
  const VIEWS = ['grid', 'list', 'slider'];
  const FILTERS = ['q', 'anime', 'artist', 'artwork'];
  const DEFAULT_SIZES = {grid: 6, list: 4};

  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘]/g, "'").toLowerCase();
  const animeTitles = record => record.anime.films ? record.anime.films.map(film => film.title) : [record.anime.name];

  function parseGalleryLocation(search) {
    const params = new URLSearchParams(search);
    const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'grid';
    const page = Number(params.get('page'));
    const size = Number(params.get('pageSize'));
    return {
      view,
      page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      size: view === 'slider' ? 1 : PAGE_SIZES.includes(size) ? size : DEFAULT_SIZES[view]
    };
  }

  function readFilters(search) {
    const params = new URLSearchParams(search);
    return Object.fromEntries(FILTERS.map(name => [name, params.get(name) || '']));
  }

  // Returns the URL for a gallery state, keeping unrelated parameters and the hash.
  function galleryUrl(href, {filters, view, page, size}) {
    const url = new URL(href);
    for (const name of FILTERS) {
      if (filters[name]) url.searchParams.set(name, filters[name]);
      else url.searchParams.delete(name);
    }
    url.searchParams.set('view', view);
    url.searchParams.set('page', String(page));
    if (view === 'slider') url.searchParams.delete('pageSize');
    else url.searchParams.set('pageSize', String(size));
    return url;
  }

  // Compares the parts of a URL that describe gallery state.
  const galleryKey = search => {
    const params = new URLSearchParams(search);
    return JSON.stringify([...FILTERS, 'view', 'page', 'pageSize'].map(name => params.get(name)));
  };

  function paginationPages(total, current) {
    if (total <= 7) return Array.from({length: total}, (_, index) => index + 1);
    const visible = new Set([1, 2, 3, total - 2, total - 1, total]);
    for (let page = current - 1; page <= current + 1; page++) {
      if (page >= 1 && page <= total) visible.add(page);
    }
    const pages = [...visible].sort((a, b) => a - b);
    const result = [];
    pages.forEach((page, index) => {
      const previous = pages[index - 1];
      if (page - previous === 2) result.push(previous + 1);
      else if (page - previous > 2) result.push(null);
      result.push(page);
    });
    return result;
  }

  const seriesOrder = name => name === 'One Piece' ? 0 : /Fullmetal|FMA/.test(name) ? 1 : name === 'Death Note' ? 2 : 3;
  const sortRecords = records => records.slice().sort((a, b) => seriesOrder(a.anime.name) - seriesOrder(b.anime.name));

  function searchText(record) {
    const {anime, artwork} = record;
    return normalize([anime.name, anime.creator, ...animeTitles(record), ...(anime.aliases || []), anime.description,
      anime.mangaCreator, artwork.title, artwork.artist, artwork.description, ...(record.tags || [])].filter(Boolean).join(' '));
  }

  function filterRecords(records, filters) {
    const words = normalize(filters.q.trim()).split(/\s+/).filter(Boolean);
    return records.filter(record =>
      (!filters.anime || animeTitles(record).includes(filters.anime)) &&
      (!filters.artist || record.artwork.artist === filters.artist) &&
      (!filters.artwork || record.artwork.title === filters.artwork) &&
      (!words.length || words.every(word => searchText(record).includes(word))));
  }

  const uniqueSorted = values => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const filterOptions = records => ({
    anime: uniqueSorted(records.flatMap(animeTitles)),
    artist: uniqueSorted(records.map(record => record.artwork.artist)),
    artwork: uniqueSorted(records.map(record => record.artwork.title))
  });

  // Footer statistics always describe the full catalogue, never the filtered view.
  function collectionStats(records) {
    const latest = records.map(record => record.addedOn)
      .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date || '') && !Number.isNaN(Date.parse(date)))
      .sort().at(-1) || null;
    return {
      latest,
      latestLabel: latest ? new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(latest)) : '',
      crossovers: records.length,
      artists: new Set(records.map(record => record.artwork.artist)).size,
      anime: new Set(records.flatMap(animeTitles)).size
    };
  }

  Object.assign(Animart, {
    PAGE_SIZES, VIEWS, FILTERS, DEFAULT_SIZES,
    normalize, animeTitles, parseGalleryLocation, readFilters, galleryUrl, galleryKey, paginationPages,
    sortRecords, filterRecords, filterOptions, collectionStats
  });
})(typeof window !== 'undefined' ? window : globalThis);
