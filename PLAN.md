# HMH Flex — Feature Implementation Plan

> Step-by-step roadmap. Each phase is built, verified (`tsc` + `next build`), and marked `[x]` upon completion.

## Completed Foundation
- [x] Next.js 16 + Tailwind + TypeScript project scaffold
- [x] Password & Multi-User Authentication (`admin` + family members via Firestore)
- [x] Google Drive OAuth2 + Folder-based Access Control
- [x] Cross-device Resume Playback (`Continue Watching` synced to Firestore)
- [x] Direct Resumable Upload to Google Drive (`/upload`)
- [x] Futuristic Admin Command Center (`/admin` with Login Logs & Watch Duration Analytics)
- [x] Cloudflare Worker Stream Proxy (`worker/stream-worker.js`)
- [x] Light / Dark Mode Theme Toggle
- [x] External Player Support (`Open in IINA`, `Open in VLC`, `Copy Stream Link`)
- [x] High-Performance Navbar with Instant Cached Search (`⌘K`) & Mobile Bottom Tab Bar
- [x] Custom 16:9 Portrait Brand Logo (`public/logo.jpg`) & App Icon (`app/icon.svg`)

---

## Upcoming Feature Phases
- [x] **Phase 1: My List / Watchlist & Favorites**
  - Firestore `watchlist` collection per user
  - `/api/watchlist` (GET, POST toggle)
  - `+ My List` / `✓ In My List` button on Hero Banner, Media Cards, and Watch Page
  - `My List` row on Home Page
- [x] **Phase 2: Smart Player Upgrades**
  - Auto-Play Next Episode + "Up Next" 5s countdown card
  - `.srt` / `.vtt` subtitle auto-detection from Drive folder + on-the-fly `.srt` → `.vtt` proxy
  - `+10s / -10s` skip buttons, playback speed (`1x`–`2x`), PiP, keyboard shortcuts (`Space`, `F`, `M`, `←/→`)
- [x] **Phase 3: Admin Drive File Manager & 5TB Storage Meter**
  - Live Google Drive storage quota meter (`used` / `5 TB`) in `/admin`
  - Rename and Delete Drive files/folders from `/admin` or folder view (admin only)
- [x] **Phase 4: PWA (Installable App for Phone & Mac)**
  - `app/manifest.webmanifest` + mobile/desktop installable app icons
  - Service worker for standalone full-screen launch
- [x] **Phase 5: Watch Party (Synced Movie Night)**
  - `/party/[id]` room backed by Firestore real-time state
  - Host play/pause/seek sync + live side chat for family & friends
- [x] **Phase 6: TMDB Rich Metadata, HD Posters & Trailers** *(requires free `TMDB_API_KEY`)*
  - Auto-match filenames to TMDB for HD posters, ratings, year, genre, synopsis, and YouTube trailer modal
  - Genre filter bar & Netflix-style Info Preview modal
