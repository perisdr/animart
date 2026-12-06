// Copies pinned browser dependencies from node_modules into public/assets and builds the icon sprite.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = name => JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8')).version;

const alpine = join(root, 'public/assets/vendor', `alpinejs-${version('alpinejs')}`);
mkdirSync(alpine, { recursive: true });
copyFileSync(join(root, 'node_modules/alpinejs/dist/cdn.min.js'), join(alpine, 'alpine.min.js'));
// The npm package omits its licence, so LICENSE.md is committed beside the script.
if (!existsSync(join(alpine, 'LICENSE.md'))) {
  throw new Error(`Missing ${join(alpine, 'LICENSE.md')}; copy it from the Alpine.js release tag.`);
}

const lucide = join(root, 'public/assets/vendor', `lucide-static-${version('lucide-static')}`);
mkdirSync(lucide, { recursive: true });
copyFileSync(join(root, 'node_modules/lucide-static/LICENSE'), join(lucide, 'LICENSE'));

// One symbol per interface action keeps icons consistent across pages.
const icons = [
  'arrow-left', 'arrow-right', 'arrow-up', 'arrow-up-right', 'chevron-right', 'chevrons-left-right',
  'copy', 'download', 'funnel', 'gallery-horizontal', 'layout-grid', 'list', 'rotate-cw', 'x'
];
const symbols = icons.map(name => {
  const svg = readFileSync(join(root, 'node_modules/lucide-static/icons', `${name}.svg`), 'utf8');
  const body = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
    .replace(/\s*\n\s*/g, '').replace(/\s+\/>/g, '/>');
  return `<symbol id="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</symbol>`;
});
mkdirSync(join(root, 'public/assets/icons'), { recursive: true });
writeFileSync(join(root, 'public/assets/icons/lucide.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg"><!-- Lucide ${version('lucide-static')}, ISC licence: ../vendor/lucide-static-${version('lucide-static')}/LICENSE -->\n${symbols.join('\n')}\n</svg>\n`);

console.log('Vendored Alpine.js, the Lucide licence and icon sprite.');
