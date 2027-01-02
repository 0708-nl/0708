import fallbackReleases from './_fallback-releases.mjs';

const ARTIST_ID = environmentValue('SPOTIFY_ARTIST_ID', '3ALqcftkgIiEwVx1mdzdKh');
const SPOTIFY_MARKET = environmentValue('SPOTIFY_MARKET', 'NL');
// On Apple Music the artist is listed as "07:08", so searching for "0708" does not work there.
const APPLE_ARTIST_ID = environmentValue('APPLE_ARTIST_ID', '1458628704');

const FRESH_MS = 15 * 60 * 1000;
const FALLBACK_MS = 5 * 60 * 1000;

let tokenCache = { accessToken: null, expiresAt: 0 };
let releasesCache = null;

function environmentValue(name, fallback = '') {
  let value = String(process.env[name] || '').trim();

  // Be forgiving when a complete NAME=value line was pasted into Vercel.
  if (value.startsWith(`${name}=`)) value = value.slice(name.length + 1).trim();

  const quoted = value.match(/^(["'])(.*)\1$/);
  return (quoted ? quoted[2].trim() : value) || fallback;
}

async function getAccessToken() {
  if (tokenCache.accessToken && Date.now() < tokenCache.expiresAt - 5_000) {
    return tokenCache.accessToken;
  }

  const clientId = environmentValue('SPOTIFY_CLIENT_ID');
  const clientSecret = environmentValue('SPOTIFY_CLIENT_SECRET');
  if (!clientId || !clientSecret) throw new Error('Spotify credentials are not configured');

  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error(`Spotify authentication failed (${response.status})`);

  const data = await response.json();
  tokenCache = {
    accessToken: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000
  };
  return tokenCache.accessToken;
}

async function spotifyGet(path, params, retry = true) {
  const token = await getAccessToken();
  const response = await fetch(`https://api.spotify.com/v1${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000)
  });

  if (response.status === 401 && retry) {
    tokenCache = { accessToken: null, expiresAt: 0 };
    return spotifyGet(path, params, false);
  }
  if (!response.ok) throw new Error(`Spotify request failed (${response.status})`);
  return response.json();
}

// "Run with the Rhythm - Single" and "Run With The Rhythm" are the same release.
// The date is part of the key because titles alone are not unique.
function releaseKey(title, date) {
  const name = String(title)
    .toLowerCase()
    .replace(/ - (single|ep)$/, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
  return `${name}|${String(date || '').slice(0, 10)}`;
}

// Apple links are a bonus: when Apple is unavailable, the saved links are used.
async function fetchAppleLinks() {
  const links = new Map(
    fallbackReleases
      .filter((release) => release.appleMusicUrl)
      .map((release) => [releaseKey(release.title, release.releaseDate), release.appleMusicUrl])
  );

  try {
    const query = new URLSearchParams({
      id: APPLE_ARTIST_ID,
      entity: 'album',
      country: SPOTIFY_MARKET,
      limit: '200'
    });
    const response = await fetch(`https://itunes.apple.com/lookup?${query}`, {
      signal: AbortSignal.timeout(4_000)
    });
    if (!response.ok) throw new Error(`status ${response.status}`);

    const { results = [] } = await response.json();
    for (const album of results) {
      if (!album.collectionViewUrl) continue;
      const key = releaseKey(album.collectionName, album.releaseDate);
      if (!links.has(key)) links.set(key, album.collectionViewUrl.split('?')[0]);
    }
  } catch (error) {
    console.error('Apple Music lookup failed:', error.message);
  }

  return links;
}

async function fetchSpotifyReleases() {
  const releases = new Map();
  let offset = 0;
  let total = Infinity;

  while (offset < total) {
    const page = await spotifyGet(`/artists/${encodeURIComponent(ARTIST_ID)}/albums`, {
      include_groups: 'album,single,compilation,appears_on',
      market: SPOTIFY_MARKET,
      limit: 10,
      offset
    });
    if (!page.items?.length) break;

    for (const release of page.items) {
      if (!release?.id || releases.has(release.id)) continue;
      releases.set(release.id, {
        id: release.id,
        title: release.name,
        artists: (release.artists || []).map((artist) => artist.name),
        artworkUrl: release.images?.[0]?.url || null,
        releaseDate: release.release_date || '',
        releaseType: release.album_group || release.album_type || 'album',
        spotifyUrl: release.external_urls?.spotify || `https://open.spotify.com/album/${release.id}`
      });
    }

    total = Number(page.total) || 0;
    offset += page.items.length;
  }

  if (!releases.size) throw new Error('Spotify returned no releases');
  return [...releases.values()];
}

async function loadReleases() {
  const [releases, appleLinks] = await Promise.all([fetchSpotifyReleases(), fetchAppleLinks()]);

  return releases
    .map((release) => ({
      ...release,
      appleMusicUrl: appleLinks.get(releaseKey(release.title, release.releaseDate)) || null
    }))
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || a.title.localeCompare(b.title));
}

export async function GET() {
  if (!releasesCache || Date.now() >= releasesCache.expiresAt) {
    try {
      releasesCache = {
        releases: await loadReleases(),
        stale: false,
        expiresAt: Date.now() + FRESH_MS
      };
    } catch (error) {
      console.error('Could not load releases, using the saved list:', error.message);
      releasesCache = {
        // Releases fetched earlier by this instance are newer than the saved list.
        releases: releasesCache?.releases || fallbackReleases,
        stale: true,
        expiresAt: Date.now() + FALLBACK_MS
      };
    }
  }

  const { releases, stale } = releasesCache;
  return Response.json(
    { releases, stale },
    {
      headers: {
        'Cache-Control': `public, s-maxage=${stale ? 300 : 900}, stale-while-revalidate=86400`
      }
    }
  );
}
