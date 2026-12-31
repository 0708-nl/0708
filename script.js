(() => {
  const dutchDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric', month: '2-digit', day: '2-digit'
  });
  let seasonTimer;
  const updateSeason = () => {
    const now = new Date();
    const parts = Object.fromEntries(dutchDate.formatToParts(now).map(part => [part.type, part.value]));
    const isChristmas = parts.month === '12';
    const isNewYear = parts.month === '01';
    document.documentElement.classList.toggle('christmas-season', isChristmas);
    document.documentElement.classList.toggle('new-year-season', isNewYear);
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

  if (document.body.classList.contains('home-page')) {
    const field = document.createElement('div');
    field.className = 'fireworks-field';
    field.setAttribute('aria-hidden', 'true');
    const svgNS = 'http://www.w3.org/2000/svg';
    for (let burst = 0; burst < 6; burst += 1) {
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.classList.add('firework-burst');
      for (let ray = 0; ray < 16; ray += 1) {
        const angle = ray * Math.PI / 8;
        const line = document.createElementNS(svgNS, 'line');
        const radius = ray % 2 ? 35 : 44;
        line.setAttribute('x1', String(50 + Math.cos(angle) * 13));
        line.setAttribute('y1', String(50 + Math.sin(angle) * 13));
        line.setAttribute('x2', String(50 + Math.cos(angle) * radius));
        line.setAttribute('y2', String(50 + Math.sin(angle) * radius));
        svg.append(line);
      }
      field.append(svg);
    }
    document.body.append(field);
  }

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

    const updateHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealItems = document.querySelectorAll('.reveal');

  if (!reducedMotion && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.animate(
            [
              { opacity: 0, transform: 'translateY(18px)' },
              { opacity: 1, transform: 'translateY(0)' }
            ],
            { duration: 620, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }
          );
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 }
    );

    revealItems.forEach((item) => {
      revealObserver.observe(item);
    });
  }

  const releaseGrid = document.getElementById('releaseGrid');
  const releaseSearch = document.getElementById('releaseSearch');
  const releaseSort = document.getElementById('releaseSort');
  const catalogueCount = document.getElementById('catalogueCount');
  const popularTracksView = document.getElementById('popularTracksView');
  const popularTracksEmbed = document.getElementById('popularTracksEmbed');

  const createReleaseListenLinks = (release) => {
    const title = release.title || 'release';
    const query = encodeURIComponent(`${(release.artists || []).join(' ')} ${title}`.trim());
    const spotifyUrl = release.spotifyUrl || `https://open.spotify.com/album/${encodeURIComponent(release.id)}`;
    const links = [
      ['Play on Spotify', spotifyUrl],
      ['Play on Apple Music', `https://music.apple.com/us/search?term=${query}`],
      ['Play on SoundCloud', `https://soundcloud.com/search?q=${query}`]
    ];
    const nav = document.createElement('nav');
    nav.className = 'release-listen-links';
    nav.setAttribute('aria-label', `Listen to ${title}`);
    links.forEach(([label, href]) => {
      const link = document.createElement('a');
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = label;
      nav.append(link);
    });
    return nav;
  };

  if (releaseGrid && releaseSearch && releaseSort && catalogueCount && popularTracksView && popularTracksEmbed) {
    let cards = Array.from(releaseGrid.querySelectorAll('.release-card'));
    let usingSavedCatalogue = false;
    const updateCatalogue = () => {
      const query = releaseSearch.value.trim().toLocaleLowerCase();
      const sort = releaseSort.value;
      if (sort === 'most-streamed') {
        releaseGrid.hidden = true;
        popularTracksView.hidden = false;
        releaseSearch.closest('.catalogue-field').hidden = true;
        if (!popularTracksEmbed.hasAttribute('src')) {
          popularTracksEmbed.src = 'https://open.spotify.com/embed/artist/3ALqcftkgIiEwVx1mdzdKh?utm_source=generator&theme=0';
        }
        catalogueCount.textContent = 'Spotify Top Tracks · order provided by Spotify';
        return;
      }

      releaseGrid.hidden = false;
      popularTracksView.hidden = true;
      releaseSearch.closest('.catalogue-field').hidden = false;
      const ordered = [...cards].sort((a, b) => {
        if (sort === 'title') {
          return a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent);
        }
        const direction = sort === 'oldest' ? 1 : -1;
        const dateA = a.dataset.date;
        const dateB = b.dataset.date;
        if (!dateA || !dateB) {
          if (!dateA && !dateB) return 0;
          return dateA ? -1 : 1;
        }
        return direction * dateA.localeCompare(dateB);
      });

      ordered.forEach((card) => {
        const searchable = `${card.querySelector('h3').textContent} ${card.querySelector('.release-meta').textContent}`.toLocaleLowerCase();
        card.hidden = !searchable.includes(query);
        releaseGrid.append(card);
      });

      const visibleCount = ordered.filter((card) => !card.hidden).length;
      catalogueCount.textContent = visibleCount === cards.length
        ? `Showing ${visibleCount} releases`
        : `Showing ${visibleCount} of ${cards.length} releases`;
      if (usingSavedCatalogue) catalogueCount.textContent += ' · saved catalogue';
    };

    const formatReleaseDate = (date) => {
      const [year, month, day] = String(date || '').split('-');
      if (!month) return year || 'Release date unavailable';
      const monthName = new Date(Date.UTC(Number(year), Number(month) - 1, 1))
        .toLocaleString('en', { month: 'short', timeZone: 'UTC' });
      return day ? `${Number(day)} ${monthName} ${year}` : `${monthName} ${year}`;
    };

    const renderReleases = (releases) => {
      if (!Array.isArray(releases) || !releases.length) return;
      const fragment = document.createDocumentFragment();

      releases.forEach((release) => {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.dataset.date = release.releaseDate || '';

        const link = document.createElement('a');
        link.href = release.spotifyUrl || `https://open.spotify.com/album/${encodeURIComponent(release.id)}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';

        if (release.artwork?.url) {
          const artwork = document.createElement('img');
          artwork.src = release.artwork.url;
          artwork.alt = `${release.title} artwork`;
          artwork.width = 320;
          artwork.height = 320;
          artwork.loading = 'lazy';
          artwork.decoding = 'async';
          link.append(artwork);
        }

        const body = document.createElement('div');
        body.className = 'release-body';
        const title = document.createElement('h3');
        title.textContent = release.title || 'Untitled release';
        const meta = document.createElement('p');
        meta.className = 'release-meta';
        const releaseKind = release.releaseType === 'single'
          ? 'Single'
          : release.releaseType === 'compilation'
            ? 'Compilation'
            : release.releaseType === 'appears_on'
              ? 'Featured release'
              : 'Album';
        meta.textContent = `${(release.artists || []).join(', ')} · ${formatReleaseDate(release.releaseDate)} · ${releaseKind} · Spotify`;
        body.append(title, meta);
        link.append(body);
        card.append(link);
        card.append(createReleaseListenLinks(release));
        fragment.append(card);
      });

      releaseGrid.replaceChildren(fragment);
      cards = Array.from(releaseGrid.querySelectorAll('.release-card'));
      updateCatalogue();
    };

    releaseSearch.addEventListener('input', updateCatalogue);
    releaseSort.addEventListener('change', updateCatalogue);
    updateCatalogue();

    fetch('/api/releases', { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`Release request failed with ${response.status}`);
        return response.json();
      })
      .then((data) => {
        usingSavedCatalogue = data.stale === true;
        renderReleases(data.releases);
      })
      .catch(() => {
        usingSavedCatalogue = true;
        updateCatalogue();
      });

  }

  const homeReleaseGrid = document.querySelector('.home-release-grid');
  if (homeReleaseGrid) {
    fetch('/api/releases', { headers: { Accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`Release request failed with ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (!Array.isArray(data.releases) || !data.releases.length) return;

        const fragment = document.createDocumentFragment();
        data.releases.slice(0, 3).forEach((release) => {
          const card = document.createElement('article');
          card.className = 'release-card';
          const link = document.createElement('a');
          link.href = release.spotifyUrl || `https://open.spotify.com/album/${encodeURIComponent(release.id)}`;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';

          if (release.artwork?.url) {
            const artwork = document.createElement('img');
            artwork.src = release.artwork.url;
            artwork.alt = `${release.title || 'Release'} artwork`;
            artwork.width = 640;
            artwork.height = 640;
            artwork.loading = 'lazy';
            artwork.decoding = 'async';
            link.append(artwork);
          }

          const body = document.createElement('div');
          body.className = 'release-body';
          const title = document.createElement('h3');
          title.textContent = release.title || 'Untitled release';
          const meta = document.createElement('p');
          meta.className = 'release-meta';
          meta.textContent = `${(release.artists || []).join(', ')} · ${String(release.releaseDate || '').slice(0, 4)} · Spotify`;
          body.append(title, meta);
          link.append(body);
          card.append(link);
          card.append(createReleaseListenLinks(release));
          fragment.append(card);
        });

        homeReleaseGrid.replaceChildren(fragment);
      })
      .catch(() => {});
  }

})();
