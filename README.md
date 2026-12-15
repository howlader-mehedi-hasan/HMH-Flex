<div align="center">
  <img src="public/logo.jpg" alt="HMH Flex Logo" width="460" />

  <h1>HMH FLEX</h1>
  <p><strong>Self-Hosted, Zero-Cost Netflix-Style Media Streaming Server Powered by Google Drive &amp; Firebase</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" alt="Next.js" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Google_Drive-Storage-4285F4?style=for-the-badge&logo=googledrive&logoColor=white" alt="Google Drive" />
    <img src="https://img.shields.io/badge/Firestore-Database-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firestore" />
    <img src="https://img.shields.io/badge/Cloudflare_Workers-Stream_Proxy-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Cloudflare Workers" />
  </p>
</div>

---

## Overview

**HMH Flex** turns your Google Drive media library into a private, Netflix-inspired streaming platform with multi-user family access control, cross-device resume playback, custom playlists, real-time audio normalization, direct resumable uploads, TMDB movie metadata, synced Watch Parties, and a Command Center admin dashboard — built to run on **100% free-tier infrastructure**.

---

## Key Features

| Category | Capabilities |
| :--- | :--- |
| **Smart Video Player** | HTTP Range-request streaming from Google Drive (instant seeking), **Auto-Play Next Episode** (`Up Next` 5s countdown), **`.srt` / `.vtt` subtitle** auto-detection & on-the-fly conversion, **`-10s` / `+10s`** skip, playback speed (`0.75x`–`2x`), **Picture-in-Picture (`PiP`)**, **Sleep Timer** (`15m`–`60m`), **Episode List Drawer** (`☰ Episodes`), and **Web Audio Normalization** (`🔊 Normalize Audio` for clear dialogue & balanced volume). |
| **Universal Resume & History** | Cross-device **Continue Watching** synced to Firestore with red card progress bars, a universal **`▶ Last Playback`** button in both Desktop & Mobile navbars, and a **`/history`** manager to remove or clear watched items. |
| **External Players (MKV/AC3/DTS)** | One-click **Open in IINA**, **Open in VLC**, and **Copy Stream Link** using 6-hour HMAC-signed stream URLs so surround-sound MKV files play with full audio. |
| **TMDB Rich Metadata & Genres** | Automatic title parsing to fetch HD posters, backdrop art, `★` ratings, release years, genres, plot synopses, embedded **YouTube Trailers** (`Info & Trailer` modal), and **Home Genre Filter** pills. |
| **My List, Playlists & Requests** | Per-user **My List** (`+ My List` / `✓ In My List`), **Custom Playlists** (`/playlists`, `🎶 + Playlist` on any Watch page), and a **Family Movie Request** system (`/requests`) with admin status tracking (`Pending` / `Added` / `Declined`). |
| **Multi-User & View Control** | Personal username/password accounts (`bcryptjs` hashed) with a **Show / Hide Password** toggle on `/login` and per-user **folder-level permissions** enforced across UI, search, thumbnails, and video streams. |
| **Admin Command Center (`/admin`)** | Live KPI cards, user management (create, edit, password reset, enable/disable, delete), **Login Activity Logs** (time, IP, device), **Watch Duration Logs** (who watched what and for how long), and a **Drive File Manager** (rename, trash) with a live **5 TB Storage Meter**. |
| **Direct Drive Upload (`/upload`)** | Drag-and-drop resumable uploads directly from the browser to Google Drive with real-time progress bars and in-app folder creation. |
| **Watch Party (`/party/[roomId]`)** | Host-synced movie nights with real-time play/pause/seek synchronization and live side chat for family & friends. |
| **UI, Mobile & PWA** | Light & Dark mode toggle, instant cached navbar search (`⌘K` / `/`), universal **`← Back`** button on desktop & mobile, **Folder Sorting** (`A→Z`, `Z→A`, `Size`), mobile bottom tab bar, custom portrait logo, and installable **PWA** support. |

---

## Architecture

```
Browser / Mobile PWA
   ├── UI, Auth, Search, Playlists, Admin ──▶ Next.js App Router (Vercel Hobby)
   ├── Users, Logs, Resume, Requests, Party ─▶ Firebase Firestore (Spark Free Plan)
   ├── Movie Posters, Ratings & Trailers   ──▶ TMDB API (Free Developer Key)
   └── Video Byte-Range Streaming          ──▶ Cloudflare Worker ──▶ Google Drive API
```

---

## Quick Setup Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```env
APP_USER=admin
APP_PASSWORD=your-initial-admin-password
SESSION_SECRET=your-long-random-secret

# Google Drive OAuth2
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/api/google/callback
GOOGLE_REFRESH_TOKEN=your-refresh-token
DRIVE_ROOT_FOLDER_ID=your-media-root-folder-id

# Firebase Firestore
FIREBASE_PROJECT_ID=your-firebase-project-id
# Place serviceAccountKey.json in project root (or set FIREBASE_SERVICE_ACCOUNT_JSON)

# Optional: TMDB Metadata & Trailers
TMDB_API_KEY=your-tmdb-v3-api-key

# Optional: Cloudflare Worker Stream Proxy
STREAM_WORKER_URL=https://hmh-flex-stream.your-subdomain.workers.dev
STREAM_SIGNING_SECRET=your-long-random-signing-secret
```

### 3. Run Locally
```bash
npm run dev
```
1. Open `http://localhost:3000/login`.
2. Sign in with username **`admin`** and your `APP_PASSWORD` to auto-create your super-admin account in Firestore.
3. Open **Command Center** (`/admin`) to create family accounts and assign specific Google Drive folders.

---

## App Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Netflix-style Home with Hero Banner, Genre Filter, Continue Watching, My List & Collections |
| `/folder/[id]` | Folder view with A→Z / Size sorting |
| `/watch/[id]` | Smart Player with Subtitles, Audio Normalization, Sleep Timer, Episodes, Playlists & VLC/IINA |
| `/playlists` | Create and manage custom movie/series playlists |
| `/history` | View and manage Continue Watching history |
| `/requests` | Family movie & show request board |
| `/party/[roomId]` | Synced Watch Party room with live chat |
| `/upload` | Direct resumable upload & folder creation (Admin) |
| `/admin` | Command Center: Users, View Control, Watch/Login Logs, 5 TB Drive Manager (Admin) |

---

## Player Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `Space` or `K` | Play / Pause |
| `J` or `←` | Rewind 10 seconds |
| `L` or `→` | Forward 10 seconds |
| `F` | Toggle Fullscreen |
| `M` | Mute / Unmute |
| `⌘K` or `/` | Open Instant Library Search |
