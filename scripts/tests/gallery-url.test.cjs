const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../../public/assets/js/gallery-state.js');

const {parseGalleryLocation: parse, galleryUrl, galleryKey} = globalThis.Animart;
const state = search => JSON.parse(JSON.stringify(parse(search)));

test('restores each view with its own page and size defaults', () => {
  assert.deepEqual(state(''), {view: 'grid', page: 1, size: 6});
  assert.deepEqual(state('?view=list'), {view: 'list', page: 1, size: 4});
  assert.deepEqual(state('?view=slider'), {view: 'slider', page: 1, size: 1});
});

test('accepts shared pages, loaded List batches, and Slider positions', () => {
  assert.deepEqual(state('?view=list&page=3&pageSize=4&anime=Death+Note'), {view: 'list', page: 3, size: 4});
  assert.deepEqual(state('?view=grid&page=2&pageSize=10&q=Hokusai'), {view: 'grid', page: 2, size: 10});
  assert.deepEqual(state('?view=slider&page=5&pageSize=12'), {view: 'slider', page: 5, size: 1});
});

test('retains legacy Grid URLs without a view parameter', () => {
  assert.deepEqual(state('?page=2&pageSize=8'), {view: 'grid', page: 2, size: 8});
});

test('rejects unknown views, unsupported sizes, and invalid page numbers', () => {
  assert.deepEqual(state('?view=unknown&page=-3&pageSize=5'), {view: 'grid', page: 1, size: 6});
  for (const page of ['0', '1.5', 'NaN', 'Infinity', '9007199254740992']) {
    assert.deepEqual(state('?view=list&page=' + page + '&pageSize=bad'), {view: 'list', page: 1, size: 4});
  }
});

test('writes shareable gallery URLs without disturbing other parameters or the hash', () => {
  const filters = {q: 'wave', anime: '', artist: 'Katsushika Hokusai', artwork: ''};
  const grid = galleryUrl('https://example.test/?ref=tv&anime=Old#piece=one', {filters, view: 'grid', page: 2, size: 8});
  assert.equal(grid.search, '?ref=tv&q=wave&artist=Katsushika+Hokusai&view=grid&page=2&pageSize=8');
  assert.equal(grid.hash, '#piece=one');
  const slider = galleryUrl(grid.href, {filters, view: 'slider', page: 5, size: 1});
  assert.equal(slider.searchParams.has('pageSize'), false);
  assert.deepEqual(state(slider.search), {view: 'slider', page: 5, size: 1});
});

test('gallery keys ignore unrelated parameters so detail links do not add history', () => {
  assert.equal(galleryKey('?view=list&page=2&utm=a'), galleryKey('?utm=b&page=2&view=list'));
  assert.notEqual(galleryKey('?view=list&page=2'), galleryKey('?view=list&page=3'));
});
