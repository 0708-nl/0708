# 0708 website

The website of 0708: plain HTML, CSS and JavaScript, plus one Vercel Function that reads the releases from Spotify. There is no build step.

## Where to find things

- Homepage: `index.html`
- Other pages: `about/`, `music/`, `hard-techno-artist/`, `privacy/` and `404.html`
- Colors and layout: `styles.css`
- Menu, releases and search: `script.js`
- New Year fireworks: `fireworks.js` (only on 1 January, Dutch time). The Christmas look (December) is in `styles.css`.
- Releases from Spotify, with Apple Music links: `api/releases.mjs`

After changing `styles.css` or `script.js`, raise the version in every HTML file and `api/release.mjs`. The press kit is at `press/`; shareable release pages use `/release/<spotify-album-id>/` and render server-side from the saved or live catalogue.

## Releases

New releases appear on the site automatically. A saved copy is used when Spotify is down. Refresh that copy after a new release:

```bash
npm run update-releases
```

This updates `api/_fallback-releases.mjs`, `index.html`, `music/index.html` and release URLs in `sitemap.xml`. Run `npm run update-releases -- --from-saved` to regenerate the music and sitemap blocks offline. Do not edit generated release blocks by hand.

On Apple Music the artist is listed as `07:08`. The Apple links are matched by title and release date.

## Run locally

```bash
npm start
```

Open `http://localhost:4173`. To load live releases, copy `.env.example` to `.env` and add the Spotify keys. Without them you see the saved list.

## Vercel

Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` in **Project > Settings > Environment Variables**. Never commit `.env`.

The main address is `www.0708.nl`; `0708.nl` redirects to it. Keep it that way in Vercel, because the pages and the sitemap use the `www` address.

## Photo

The About photo is `bio/pfp-*` (480 and 900 pixels wide). The homepage uses `bio/hero-*` (1100, 1800, 2600 and 3611 pixels wide), a wider and sharper version of that photo made with AI. When you replace it, replace all of those files. `bio/pfp.jpg` is the original and is not put online.

On the homepage the name stands behind the car. `bio/car-line.svg` is the line along the horizon and roof that makes this work, so it only fits this photo. The page background is `bio/glow.webp` (the evening light) with `bio/asphalt.webp` (fine road grain) on top.
