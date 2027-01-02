(() => {
  const dutchDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric', month: '2-digit', day: '2-digit'
  });
  let seasonTimer;
  let hasNewYearDecorations = false;

  // Fireworks and greeting are only loaded on 1 January (Dutch time).
  const addNewYearDecorations = () => {
    if (hasNewYearDecorations) return;
    hasNewYearDecorations = true;

    const greeting = document.createElement('span');
    greeting.className = 'new-year-greeting';
    greeting.textContent = 'Happy New Year';
    document.querySelector('.site-header')?.append(greeting);

    if (!document.body.classList.contains('home-page')) return;
    const field = document.createElement('div');
    field.className = 'fireworks-field';
    field.setAttribute('aria-hidden', 'true');
    const fireworks = document.createElement('script');
    fireworks.src = '/fireworks.js?v=1';
    document.body.append(field, fireworks);
  };

  const updateSeason = () => {
    const now = new Date();
    const parts = Object.fromEntries(dutchDate.formatToParts(now).map(part => [part.type, part.value]));
    const isChristmas = parts.month === '12';
    const isNewYear = parts.month === '01' && parts.day === '01';
    document.documentElement.classList.toggle('christmas-season', isChristmas);
    document.documentElement.classList.toggle('new-year-season', isNewYear);
    if (isNewYear) addNewYearDecorations();
    // Find the next Dutch midnight, including days with a daylight saving change.
    const today = dutchDate.format(now);
    let low = now.getTime();
    let high = low + 36 * 60 * 60 * 1000;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (dutchDate.format(middle) === today) low = middle;
      else high = middle;
    }
    window.clearTimeout(seasonTimer);
    seasonTimer = window.setTimeout(updateSeason, high - now.getTime() + 100);
  };
  updateSeason();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateSeason();
  });

  const header = document.querySelector('.site-header');
  const navToggle = document.querySelector('.nav-toggle');
  const siteNav = document.querySelector('.site-nav');

  const closeNavigation = () => {
    if (!header || !navToggle) return;
    header.classList.remove('nav-open');
    navToggle.setAttribute('aria-expanded', 'false');
  };

  if (header && navToggle && siteNav) {
    navToggle.addEventListener('click', () => {
      const willOpen = navToggle.getAttribute('aria-expanded') !== 'true';
      header.classList.toggle('nav-open', willOpen);
      navToggle.setAttribute('aria-expanded', String(willOpen));
    });

    siteNav.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeNavigation();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && header.classList.contains('nav-open')) {
        closeNavigation();
        navToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (header.classList.contains('nav-open') && !header.contains(event.target)) {
        closeNavigation();
      }
    });
  }

  document.querySelectorAll('[data-year]').forEach((item) => {
    item.textContent = new Date().getFullYear();
  });

  const RELEASE_TYPES = { single: 'single', compilation: 'compilation', appears_on: 'featured release' };

  const COVER_640 = 'ab67616d0000b273';
  const COVER_300 = 'ab67616d00001e02';
  const HOME_SIZES = '(max-width: 560px) 112px, (max-width: 720px) 48vw, 32vw';
  const MUSIC_SIZES = '(max-width: 560px) 112px, (max-width: 720px) 48vw, (max-width: 1100px) 31vw, 23vw';
  const FEATURED_SIZES = '(max-width: 560px) 92vw, (max-width: 1100px) 38vw, 352px';

  const formatReleaseDate = (date) => {
    const [year, month, day] = String(date || '').split('-');
    if (!month) return year || 'Release date unavailable';
    const monthName = new Date(Date.UTC(Number(year), Number(month) - 1, 1))
      .toLocaleString('en', { month: 'short', timeZone: 'UTC' });
    return day ? `${Number(day)} ${monthName} ${year}` : `${monthName} ${year}`;
  };

  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  };

  // Keep this markup the same as card in scripts/update-releases.mjs.
  const createReleaseCard = (release, { featured = false, sizes = HOME_SIZES } = {}) => {
    const card = createElement('article', `release-card${featured ? ' release-card--featured' : ''}`);
    card.dataset.id = release.id;
    card.dataset.date = release.releaseDate || '';

    const artwork = document.createElement('img');
    artwork.alt = '';
    artwork.width = 640;
    artwork.height = 640;
    artwork.decoding = 'async';
    artwork.loading = 'lazy';
    const url = release.artworkUrl || '/favicon.svg';
    // Spotify serves the same cover at 300px under a different prefix.
    if (url.includes(COVER_640)) {
      artwork.sizes = featured ? FEATURED_SIZES : sizes;
      artwork.srcset = `${url.replace(COVER_640, COVER_300)} 300w, ${url} 640w`;
    }
    artwork.src = url;

    const body = createElement('div', 'release-body');
    if (featured) body.append(createElement('p', 'release-label', 'Latest release'));
    const meta = createElement('p', 'release-meta');
    meta.append(
      createElement('span', '', release.artists.join(', ')),
      createElement('span', '', `${formatReleaseDate(release.releaseDate)}, ${RELEASE_TYPES[release.releaseType] || 'album'}`)
    );
    body.append(createElement(featured ? 'h2' : 'h3', 'release-title', release.title), meta);

    const links = createElement('div', 'release-listen-links');
    [['Spotify', release.spotifyUrl], ['Apple Music', release.appleMusicUrl]].forEach(([label, href]) => {
      if (!href) return;
      const link = createElement('a', '', label);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `Play ${release.title} on ${label}`);
      links.append(link);
    });
    body.append(links);
    card.append(artwork, body);
    return card;
  };

  // The HTML already holds a saved list. Only replace it when the live list is different.
  const showReleases = (container, releases, options) => {
    const shown = Array.from(container.querySelectorAll('.release-card'), (card) => card.dataset.id);
    if (shown.join() === releases.map((release) => release.id).join()) return;
    container.replaceChildren(...releases.map((release) => createReleaseCard(release, options)));
  };

  const loadReleases = async () => {
    const response = await fetch('/api/releases', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Release request failed with ${response.status}`);
    const { releases } = await response.json();
    if (!Array.isArray(releases) || !releases.length) throw new Error('No releases received');
    return releases;
  };

  const latestRelease = document.getElementById('latestRelease');
  const homeReleases = document.getElementById('homeReleases');
  if (latestRelease && homeReleases) {
    loadReleases()
      .then((releases) => {
        showReleases(latestRelease, releases.slice(0, 1), { featured: true });
        showReleases(homeReleases, releases.slice(1, 4));
      })
      .catch((error) => console.warn('Showing the saved releases:', error.message));
  }

  const releaseGrid = document.getElementById('releaseGrid');
  if (releaseGrid) {
    const search = document.getElementById('releaseSearch');
    const sort = document.getElementById('releaseSort');
    const count = document.getElementById('catalogueCount');
    const empty = document.getElementById('catalogueEmpty');
    const popularView = document.getElementById('popularTracksView');
    const popularEmbed = document.getElementById('popularTracksEmbed');

    const titleOf = (card) => card.querySelector('.release-title').textContent;
    const byDate = (a, b) => a.dataset.date.localeCompare(b.dataset.date) || titleOf(b).localeCompare(titleOf(a));
    const orders = {
      newest: (a, b) => byDate(b, a),
      oldest: byDate,
      title: (a, b) => titleOf(a).localeCompare(titleOf(b))
    };

    const updateCatalogue = () => {
      const showPopular = sort.value === 'most-streamed';
      releaseGrid.hidden = showPopular;
      popularView.hidden = !showPopular;
      search.closest('.catalogue-field').hidden = showPopular;

      if (showPopular) {
        empty.hidden = true;
        count.textContent = '';
        if (!popularEmbed.hasAttribute('src')) {
          popularEmbed.src = 'https://open.spotify.com/embed/artist/3ALqcftkgIiEwVx1mdzdKh?utm_source=generator&theme=0';
        }
        return;
      }

      const query = search.value.trim().toLowerCase();
      const cards = Array.from(releaseGrid.querySelectorAll('.release-card')).sort(orders[sort.value]);
      cards.forEach((card) => {
        const text = `${titleOf(card)} ${card.querySelector('.release-meta').textContent}`.toLowerCase();
        card.hidden = !text.includes(query);
      });
      releaseGrid.append(...cards);

      const visible = cards.filter((card) => !card.hidden).length;
      empty.hidden = visible > 0;
      count.textContent = visible === cards.length
        ? `${visible} releases`
        : `${visible} of ${cards.length} releases`;
    };

    search.addEventListener('input', updateCatalogue);
    sort.addEventListener('change', updateCatalogue);
    updateCatalogue();

    loadReleases()
      .then((releases) => {
        showReleases(releaseGrid, releases, { sizes: MUSIC_SIZES });
        updateCatalogue();
      })
      .catch((error) => console.warn('Showing the saved releases:', error.message));
  }
  // The assistant handles its own availability check and never blocks the release pages.
  const assistantLoader = document.createElement('script');
  assistantLoader.src = '/assistant.js?v=2';
  assistantLoader.async = true;
  document.head.append(assistantLoader);
})();
