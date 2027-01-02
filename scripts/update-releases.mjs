// Saves the current live releases into the site, so visitors still see the full
// list when Spotify or JavaScript is unavailable. Run: npm run update-releases
import { readFile, writeFile } from 'node:fs/promises';
import fallbackReleases from '../api/_fallback-releases.mjs';

const SITE = 'https://www.0708.nl';
const APPLE_LOOKUP = 'https://itunes.apple.com/lookup?id=1458628704&entity=album&country=NL&limit=200';
const root = new URL('../', import.meta.url);

const getJson = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
};

const key = (title, date) =>
  `${title.toLowerCase().replace(/ - (single|ep)$/, '').replace(/[^\p{L}\p{N}]/gu, '')}|${date.slice(0, 10)}`;

const savedOnly = process.argv.includes('--from-saved');
const live = savedOnly ? { releases: fallbackReleases } : await getJson(`${SITE}/api/releases`);
if (live.stale || !live.releases?.length) {
  throw new Error('The live site is showing its saved list, so there is nothing new to save.');
}

const appleLinks = new Map();
for (const album of savedOnly ? [] : (await getJson(APPLE_LOOKUP)).results) {
  if (!album.collectionViewUrl) continue;
  const id = key(album.collectionName, album.releaseDate);
  if (!appleLinks.has(id)) appleLinks.set(id, album.collectionViewUrl.split('?')[0]);
}

const releases = live.releases.map((release) => ({
  id: release.id,
  title: release.title,
  artists: release.artists,
  artworkUrl: release.artworkUrl || release.artwork?.url || null,
  releaseDate: release.releaseDate,
  releaseType: release.releaseType,
  spotifyUrl: release.spotifyUrl,
  appleMusicUrl: release.appleMusicUrl || appleLinks.get(key(release.title, release.releaseDate)) || null
}));

const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const types = { single: 'single', compilation: 'compilation', appears_on: 'featured release' };

const formatDate = (date) => {
  const [year, month, day] = date.split('-');
  if (!month) return year;
  const name = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en', { month: 'short', timeZone: 'UTC' });
  return day ? `${Number(day)} ${name} ${year}` : `${name} ${year}`;
};

const COVER_640 = 'ab67616d0000b273';
const COVER_300 = 'ab67616d00001e02';
const HOME_SIZES = '(max-width: 560px) 112px, (max-width: 720px) 48vw, 32vw';
const MUSIC_SIZES = '(max-width: 560px) 112px, (max-width: 720px) 48vw, (max-width: 1100px) 31vw, 23vw';
const FEATURED_SIZES = '(max-width: 560px) 92vw, (max-width: 1100px) 38vw, 352px';

const coverSet = (url, sizes) =>
  url?.includes(COVER_640)
    ? ` srcset="${url.replace(COVER_640, COVER_300)} 300w, ${url} 640w" sizes="${sizes}"`
    : '';

// Keep this markup the same as createReleaseCard in script.js.
const card = (release, { featured = false, sizes = HOME_SIZES, detailsPage = false } = {}) => {
  const heading = featured ? 'h2' : 'h3';
  const details = `${formatDate(release.releaseDate)}, ${types[release.releaseType] || 'album'}`;
  const link = (href, label) =>
    `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer" aria-label="Play ${escape(release.title)} on ${label}">${label}</a>`;
  return `          <article class="release-card${featured ? ' release-card--featured' : ''}" data-id="${escape(release.id)}" data-date="${escape(release.releaseDate)}">
            <img src="${escape(release.artworkUrl || '/favicon.svg')}"${coverSet(release.artworkUrl, featured ? FEATURED_SIZES : sizes)} alt="" width="640" height="640" loading="lazy" decoding="async">
            <div class="release-body">
${featured ? '              <p class="release-label">Latest release</p>\n' : ''}              <${heading} class="release-title">${escape(release.title)}</${heading}>
              <p class="release-meta"><span>${escape(release.artists.join(', '))}</span> <span>${escape(details)}</span></p>
              <div class="release-listen-links">
                ${[link(release.spotifyUrl, 'Spotify'), release.appleMusicUrl && link(release.appleMusicUrl, 'Apple Music'), detailsPage && `<a class="release-detail-link" href="/release/${encodeURIComponent(release.id)}/" aria-label="Release details for ${escape(release.title)}">Details &amp; share</a>`].filter(Boolean).join('\n                ')}
              </div>
            </div>
          </article>`;
};

const fill = async (file, blocks) => {
  const url = new URL(file, root);
  let html = await readFile(url, 'utf8');
  for (const [name, content] of Object.entries(blocks)) {
    const pattern = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(\\s*<!-- ${name}:end -->)`);
    if (!pattern.test(html)) throw new Error(`${file} has no ${name} markers`);
    html = html.replace(pattern, (_match, start, end) => `${start}\n${content}${end}`);
  }
  await writeFile(url, html);
};

if (!savedOnly) await writeFile(
  new URL('api/_fallback-releases.mjs', root),
  `// Generated by scripts/update-releases.mjs. Do not edit by hand.\nexport default ${JSON.stringify(releases, null, 2)};\n`
);
if (!savedOnly) await fill('index.html', {
  latest: card(releases[0], { featured: true }),
  releases: releases.slice(1, 4).map((release) => card(release)).join('\n')
});
await fill('music/index.html', { releases: releases.map((release) => card(release, { sizes: MUSIC_SIZES, detailsPage: true })).join('\n') });

await fill('sitemap.xml', { 'release-pages': releases.map(release => '  <url><loc>' + SITE + '/release/' + encodeURIComponent(release.id) + '/</loc></url>').join('\n') });

const missing = releases.filter((release) => !release.appleMusicUrl).map((release) => release.title);
console.log(`Saved ${releases.length} releases.${missing.length ? ` No Apple Music link for: ${missing.join(', ')}` : ''}`);
