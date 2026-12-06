# SADDAM PLAYER

**A COMPLETE PROFESSIONAL IPTV & MEDIA PLAYER** — Live TV • Movies • Series • Catch-up • Radio • EPG

SADDAM PLAYER is a production-grade, multi-language (العربية / Français / English, RTL+LTR) media player
with an original gold-on-midnight identity, an animated intro with sound, TV-remote friendly spatial
navigation, and real streaming playback (HLS / MPEG-TS via HLS / progressive MP4 / MP3-AAC radio).

> ⚖️ **Legal notice:** SADDAM PLAYER ships **without any content**. No channels, movies, series,
> subscriptions or paid streams are included. You must add **your own legally authorized** IPTV
> sources (Xtream Codes credentials or M3U/M3U8 + XMLTV playlists).

---

## 1. Features

| Area | What is implemented (real, wired end-to-end) |
|---|---|
| **Subscriptions** | Xtream Codes API + M3U/M3U8 import, connection test, full sync (categories, live, radio, VOD, series), multi-subscription management, edit/delete/activate, expiry & max-connections display, XMLTV EPG import |
| **Live TV** | 3-column layout (categories / channel list with logo+quality+LIVE dot / preview player), favorites (main + 2 extra lists), channel history, search, zapping prev/next, fullscreen player, EPG now/next + progress bar + programme grid |
| **Player** | hls.js (Media3-class engine for the web): HLS live & VOD, quality level selection, audio track selection, subtitle track selection, volume/mute, seek, fullscreen, auto-retry & reconnect, CORS-proxy fallback, resume-from-position |
| **Movies** | Poster grid with rating/quality badges, categories sidebar, continue-watching, favorites lists, search + voice search (Web Speech when available), sort (newest/year/rating/name), year & country facets, provider filters (Netflix/Amazon/Disney/Apple/HBO — filtered from *your* data only), detail sheet (plot, genre, director, cast, duration), play, resume, download |
| **Series** | Grid + detail with seasons & episodes (fetched from `get_series_info`), episode plot, resume per episode, next/previous episode inside the player |
| **Catch-up** | Server-capability aware (tv_archive / catchup tags), 7-day date picker, archive programme list (XMLTV DB or `get_simple_data_table`), timeshift URL playback with seek |
| **Radio** | Station list + categories + search + favorites, sticky audio player bar (HLS or direct), history |
| **Downloads** | Real offline downloads: streamed through the proxy, progress tracked, blob persisted in IndexedDB, offline playback, delete |
| **EPG** | Now/next + progress, programme guide, XMLTV parsing into PostgreSQL, Xtream `get_short_epg` fallback |
| **Search** | Unified across channels, movies, series, radio |
| **Favorites / History** | 3 favorite lists, move between lists, watch history with position & progress bars, clear with confirmation |
| **Settings** | Language (ar/fr/en + RTL), theme (gold/blue/purple), simple home, key help, intro & sound toggles, preferred quality, auto-retry, proxy mode, subtitle preference, export/import JSON, clear local data, troubleshooting (test/sync), about |
| **TV & phone** | Spatial keyboard/remote navigation (arrows/OK/back), focus rings, PWA installable on Android phones, tablets, Android TV browsers; responsive layouts |
| **Identity** | Original logo (SVG + PNG icon), animated intro with WebAudio sound design, skippable, consistent gold identity |

## 2. Tech stack

- **Next.js 16 (App Router)** + React 19 + TypeScript (strict)
- **PostgreSQL + Drizzle ORM** (subscriptions, categories, channels, VOD, EPG programmes, favorites, history, settings, downloads)
- **hls.js** for HLS/MPEG-TS playback, native fallback on Safari
- **Tailwind CSS 4** with theme variables (gold / blue / purple)
- Server-side stream proxy (`/api/proxy`) with m3u8 URI rewriting to bypass CORS when needed

## 3. Build & run

```bash
# requirements: Node.js 20+, PostgreSQL 14+
cp .env.example .env          # set DATABASE_URL
npm install
npx drizzle-kit push          # create tables
npm run build
npm start                     # http://localhost:3000
# or development:
npm run dev
```

Environment variables:

| Var | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (required) |

No third-party API keys are required: all IPTV credentials are entered by the user inside the app
and stored in **your own** database.

## 4. Install on devices

- **Phone / tablet (Android 8+):** open the site in Chrome → *Add to Home screen* (PWA, standalone, landscape).
- **Android TV / TV box:** open the URL in a TV browser (or sideload a PWA wrapper). All navigation works with the
  remote: ◀ ▶ ▲ ▼ move focus, OK/Enter activates, Back/Esc returns, in-player: Space play/pause, ◀/▶ zap or seek,
  ▲/▼ volume, F fullscreen, M mute.
- **APK packaging (optional):** wrap the PWA with Bubblewrap (`bubblewrap init --manifest https://your-host/manifest.webmanifest`)
  or Capacitor to produce a signed APK. Signing keys must be supplied by you and are **never** committed.
- **Full source bundle:** a ready archive of this repository (without `node_modules`, `.next`, `.env`) is served at
  `/downloads/saddam-player-source-v1.0.0.tar.gz` and linked from *Settings → About → Download source code*.
  No compiled APK binary is distributed from this environment; APKs must be produced by you (CI or locally)
  because they require the Android SDK and your signing key.

## 4.1 Get the installable APK in 5 minutes (GitHub)

1. GitHub → Settings → Developer settings → **Personal access token** (scopes: `repo`, `workflow`).
2. Download & extract the source bundle (`/downloads/saddam-player-source-v1.0.0.tar.gz`).
3. Run: `bash publish-github.sh <YOUR_GITHUB_USERNAME> <YOUR_TOKEN>`
   — it creates the `SADDAM-PLAYER` repository, pushes the code, and triggers CI.
4. Open **Actions → Android APK**; when the run completes download the artifact
   `saddam-player-debug-apk` → `app-debug.apk` (debug-signed, installs on phones **and** Android TV).
5. Prefer the web app only? Skip all of this and install the PWA from your host URL.

Manual equivalent (no script):

```bash
git init && git add -A && git commit -m "SADDAM PLAYER v1.0.0"
git branch -M main
git remote add origin https://github.com/<USER>/SADDAM-PLAYER.git   # create the empty repo on github.com first
git push -u origin main
```

## 5. Repository / CI

- `.github/workflows/ci.yml` — typegen + typecheck + production build on every push/PR.
- `.github/workflows/release.yml` — builds a release bundle and uploads it as a GitHub Actions artifact;
  when a `SIGNING_KEY_*` secret is configured it can also package a signed APK via Bubblewrap.
- `TESTS.md` — executed verification report + manual QA checklist.

## 6. Native Android player (real APK)

The `android/` folder contains a **native Kotlin app** (not a webview wrapper):

- **Media3 ExoPlayer** (`PlayerActivity`) — HLS / MPEG-TS / DASH / progressive, quality cycling,
  audio-track cycling, subtitle toggle, resume position, auto-retry on network errors.
- **Jetpack Compose UI** with a `NavigationRail` that works with touch **and** Android TV D-pad
  (Home / Live TV / Movies / Series / Subscriptions), `LEANBACK_LAUNCHER` + TV banner + adaptive icon.
- **Xtream Codes + M3U** client (OkHttp), local JSON cache sync, favorites & watch-history with resume.
- Languages: English + Arabic resources.

Build the installable APK (same package runs on phones, tablets and Android TV):

```bash
# locally (Android Studio or CLI with Android SDK 34 + JDK 17):
cd android && gradle assembleDebug      # -> app/build/outputs/apk/debug/app-debug.apk
```

or push this repository to GitHub: `.github/workflows/android.yml` builds `app-debug.apk`
in GitHub Actions and uploads it as a downloadable artifact — **no signing key needed for debug**.
For a signed release APK add your keystore as secrets and extend the workflow (never commit keys).

## 7. Project structure

```
src/
  app/
    api/            # subscriptions, browse, search, userdata, proxy, health
    live/ movies/ series/ catchup/ radio/ downloads/ favorites/ history/ search/ settings/
  components/       # Shell, Player (hls.js), Intro, ui kit
  db/               # Drizzle schema + client
  lib/              # xtream integration, i18n (ar/fr/en), api client, app context
public/             # PWA manifest, service worker, icon
```

## 7. What you must provide

1. Your own IPTV subscription data (Xtream: server/user/password, or an M3U URL) that you are authorized to use.
2. Optional XMLTV URL for richer EPG / catch-up listings.
3. Optional Android signing keystore if you package APKs in CI.

## 8. License

MIT — see [LICENSE](./LICENSE). Brand "SADDAM PLAYER" and its logo are original works of this project.
