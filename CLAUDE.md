# desktop-tutorial

A collection of tutorial projects and PWA apps.

## Projects

### memo-pwa (Markdown Memo App)

A fully functional PWA memo application with:
- Markdown editing and preview
- Local storage (IndexedDB)
- Offline support via Service Worker
- Download memos as .md files
- PWA installation on mobile

**Live:** https://nono-6005.github.io/desktop-tutorial/memo/
(Files live under `memo/`; the root `index.html` just redirects there. Kept isolated from other apps so each has its own PWA scope — see "PWA scope isolation" below.)

### sns-launcher (SNS Quick Launcher)

A PWA app for opening multiple SNS accounts with one click:
- Account registration (platform + URL/username + display name + description)
- LocalStorage persistence
- Offline support via Service Worker
- PWA installation on mobile/desktop

**Live:** https://nono-6005.github.io/desktop-tutorial/sns-launcher/

### podcast-studio (Podcast Studio)

A PWA app for recording and editing podcasts, fully local (no server, no data sent):
- Multi-track microphone recording (Web Audio API; each recording becomes a track)
- Auto noise gate ("声だけ録音", default ON, AudioWorklet): passes only voice-band (300–3400Hz) energy above an adaptively tracked noise floor, for outdoor/cycling use
- Per-track volume, single-track preview, delete
- Simultaneous mixdown playback (OfflineAudioContext)
- Metadata (title / description / cover image)
- WAV export of the mixed audio + text export of metadata
- Offline support via Service Worker
- PWA installation on mobile/desktop

**Live:** https://nono-6005.github.io/desktop-tutorial/podcast-studio/

Like memo and sns-launcher, this is a build-free single `index.html` (vanilla JS, no
framework). It was originally distributed as a React + Claude-API version, but the
AI title/description feature was **deliberately dropped**: on GitHub Pages (public,
no backend) an API key can't be kept secret and would let anyone run up charges on the
account. This app therefore makes **no external network requests at all** — everything
stays on-device. Do not reintroduce client-side API-key calls here.

### screenshot-studio (Screenshot Studio)

A PWA app for capturing screens/windows/tabs (Chrome `getDisplayMedia`):
- Capture target picked in Chrome's share dialog (entire screen, other apps' windows, or tabs)
- Full capture or drag-to-select region crop
- "共有を開始" keeps the share alive for repeated captures; floating capture buttons via Document Picture-in-Picture (Chrome 116+)
- In-app shortcuts only (Alt+S full / Alt+R region) — a web app cannot register OS-wide global hotkeys
- Saves to IndexedDB, gallery, PNG/JPEG/WebP download
- Offline support via Service Worker, PWA installation

**Live:** https://nono-6005.github.io/desktop-tutorial/スクショ/

Like memo and sns-launcher, this is a build-free single `index.html` with vanilla JS.
All screenshot data is stored locally in IndexedDB on your device — no external uploads.

### video-player (動画プレイヤー)

A PWA video player for files on the device, fully local (no uploads):
- Open videos via file picker or drag & drop (multiple → playlist)
- Optional "端末に保存": stores the video blobs in IndexedDB so the playlist survives reloads
- Remembers playback position per video (localStorage `vp_positions`) and resumes
- Speed (0.25–3x), ±10s skip, A-B repeat, loop, continuous play
- Subtitles (.srt auto-converted to .vtt / .vtt), frame snapshot → PNG, PiP, fullscreen
- Keyboard shortcuts, double-tap left/right to seek on mobile, Media Session (lock screen controls)
- Background playback: on touch devices, when the app is hidden/locked playback hands off to an `<audio>` element at the same position (browsers pause `<video>` in background), and returns to the video on come-back; toggle `prefs.bg`
- SD card / folder: "📁 SD/フォルダ" uses `showDirectoryPicker` to register videos as links (FileSystemFileHandle stored in IndexedDB, no copy); permission is re-requested on tap after restart. Falls back to a session-only `webkitdirectory` input
- MPEG-TS playback (files that are really TS but named .mp4, etc.): on a `<video>` error the file header is sniffed; if TS (188/192-byte packets) it is repackaged to fMP4 in the browser with the vendored `video-player/mux-mp4.min.js` (mux.js 6.3.0, Apache-2.0, no re-encode) and fed to MediaSource. H.264 + AAC(ADTS) only. TS has no index, so seeking estimates the byte offset from time, snaps to a keyframe (random_access_indicator), measures the landing time and corrects. No background-audio handoff for TS. The error panel also sniffs the real container/codec
- Optional direct video URL playback (the SW never caches cross-origin or media requests)
- Offline support via Service Worker, PWA installation

**Live:** https://nono-6005.github.io/desktop-tutorial/video-player/

Build-free single `index.html` with vanilla JS, like memo and sns-launcher.

#### video-player: 調査で分かったこと（Android Chrome + SDカード）

- **拡張子は当てにならない。** SDカードの `.mp4`（5GB / 1.1GB）の中身が MPEG-TS だった。Androidのファイル情報画面の「MP4」は拡張子による表示で、中身の証明にならない。症状は `DEMUXER_ERROR_COULD_NOT_OPEN: open context failed`（= コーデック非対応ではなく、コンテナを開けない）。
- **最初に疑うのはSDカードやファイルサイズではなく、中身の形式。** 再生失敗時の赤いエラーパネル（読み出しテスト・先頭バイトの形式判定・MP4構造/コーデック）で切り分ける。読み出しテストが先頭/1〜4GB/末尾ですべてOKなら、SDカード・5GB超は原因ではない。
- **誤診の教訓:** 「HEVCの可能性」「巨大ファイルで開けない」と先に推測したが外れた。診断パネルで事実を取ってから直すこと。blob URL 失敗時の SW Range ストリーミング再試行は残してあるが、今回の原因には効かなかった。
- **TSの再生:** Chrome は TS を直接再生できない。mux.js(同梱, Apache-2.0)で fMP4 に組み替え、MediaSource へ。H.264+AAC(ADTS)のみ。MPEG-2/HEVC/AC-3 は不可。ffmpeg の `-mpegts_m2ts_mode 1` は AAC を stream_type 0x06 で書くため mux.js が音声を拾えない（テスト作成時の癖。実機のM2TSは AC-3 が多く、いずれにせよ非対応）。
- **シーク:** TS に目次は無い。時刻→バイト位置を比例推定 → `random_access_indicator` のキーフレームへ丸め → 着地時刻を測って補正（最大4回）。`keepOriginalTimestamps: true` + `sb.timestampOffset = -(t0-0.5)`。
- **mux.js のAPI:** `mux-mp4.min.js` のグローバルは `muxjs.Transmuxer`（`muxjs.mp4.Transmuxer` ではない）。
- **保存先をSDカードにはできない。** ブラウザ/PWAのIndexedDBの保存先はブラウザが決める。SD内の動画は「コピーせず直接再生」するのが上限。ダウンロードの保存先だけは Chrome 設定で変更可。
- **Android Chrome に `showDirectoryPicker` は無い**（デスクトップのみ）。「📁 SD/フォルダ」は Android では通常の複数選択ファイルピッカーにフォールバック。フォルダの記憶（ハンドル保存）はデスクトップ向け。
- **iOS/Android 共通:** `loadedmetadata` 待ちで `play()` すると再生が始まらない端末がある。選択直後に `load()`→`play()`、IndexedDB保存は裏で行う。300MB超は端末にコピーしない。
- **バックグラウンド再生:** 画面を離すと `<video>` は止まるため `<audio>` に位置を引き継ぐ方式。TS(MediaSource)は引き継げない（未対応）。
- **Android のファイル選択:** `<input type=file accept>` に `video/*` を入れると「操作の選択（カメラ/ボイスレコーダー/ファイル）」が挟まり、タップしても進まないように見える。`video/*` は使わず拡張子リストだけにする。
- **ファイルの場所を覚える:** `showOpenFilePicker` が使えるブラウザでは「＋ 動画を開く」がハンドルを IndexedDB に保存（linked 項目）し、開き直しても履歴/一覧からそのまま再生（許可の確認のみ）。使えないブラウザ（現状の Android Chrome 想定）では通常の `<input type=file>` になり、Chrome が必ず「操作の選択（カメラ/ボイスレコーダー/ファイル）」を挟む（`video/*` を外しても拡張子→video/xxx に変換されるため消せない）。履歴のタップ→選び直しが必要なのはブラウザの制限。「このブラウザで使える機能」の○×で実機の対応を確認できる。
- **プレイリストの永続化:** 本体を保存しない動画も、名前+サイズの並びを localStorage `vp_playlist` に保存し、開き直すと「未読み込み(ghost)」として表示。まとめて選び直すと key(名前|サイズ)で元の位置に差し込む。次/前/自動送りは ghost をとばす。再生履歴は `vp_positions`（n/s/u/x 付き）。
- **テストのコツ:** Playwright(Chromium)で、`URL.createObjectURL` を差し替えて blob を失敗させるとフォールバック経路を再現できる。時刻入りの検証動画は `geq=lum='255*T/300'` の輝度で作ると、シーク着地位置をピクセルから読める。実機(Android)の確認はユーザーのスクリーンショット頼み。

### tools (Threadsデモ)

A build-free HTML page, originally scoped per `PROJECT_PACKAGE.md` (the Lv4 spec this
was built from) as a pair of tools (Threadsデモ + JSON保管庫) synced via Supabase.
Downgraded, then partially re-added, at the user's request: first to
localStorage-only (Supabase Magic Link sign-in didn't work in practice), then
JSON保管庫 was dropped entirely (not useful outside developer/debug use), then the
JSON export button was dropped (seemed unused) but later restored once the actual
use case came up — pasting exported JSON into an AI chat (ChatGPT/Claude.ai) to have
it read the posts. What's left:
- **Threadsデモ** (`tools/index.html`) — post creation, editing, tree replies,
  delete, TL reset, JSON export (backup / for pasting into an AI chat — not sync)
- localStorage CRUD helpers in `tools/app.js` (single `tools_records` key; record
  shape: `id`/`type`/`title`/`content`/`data`/`created_at`/`updated_at`)

No login, no cross-device sync — each browser's data stays local to that browser.

**Live:** https://nono-6005.github.io/desktop-tutorial/tools/
No setup required — works immediately once deployed.

Unlike the other three apps, this one is **not a PWA** (no `manifest.json`/`sw.js`).
It still lives in its own `tools/` subdirectory per "PWA scope isolation" below, to
keep it isolated from the other apps' folders.

## Available Skills

### /memo-pwa

Create and deploy a PWA memo app to any GitHub repository.

```
/memo-pwa --app-name "My Notes" --theme-color "#FF5733"
```

See `.claude/skills/memo-pwa.md` for details.

### /podcast-studio

Create and deploy a Podcast Studio PWA app (multi-track recording/mixing, WAV export,
optional AI-assisted title/description generation) to any GitHub repository. Unlike
`/memo-pwa`, this generates a React + Vite + Tailwind project (source in
`{app-dir}-app/`) that must be built (`npm install && npm run build`) into a sibling
`{app-dir}/` directory before it can be served.

```
/podcast-studio --app-name "Podcast Studio" --theme-color "#4c1d95"
```

See `.claude/skills/podcast-studio.md` for details.

### /new-pwa-app

Generic workflow for creating (or fixing) a build-free single-`index.html` PWA in its own
folder: scaffold from templates, implement, verify with Playwright, update docs, PR,
auto-merge, confirm deploy, report the live URL. Includes the Android/iOS/SW lessons
learned from video-player.

```
bash .claude/skills/new-pwa-app/scaffold.sh <folder> "<App Name>" "#4c1d95" "🎬"
node .claude/skills/new-pwa-app/verify.js http://localhost:8765/<folder>/
```

See `.claude/skills/new-pwa-app/SKILL.md` for details.

## Development

- Branch: `ccr-565aa327-64pw8q` (feature development)
- Main: `main` (production, auto-deployed to GitHub Pages)

## Key Files

- `index.html` - Root redirect to `memo/`
- `memo/index.html` - Memo app (UI + JavaScript + IndexedDB)
- `memo/manifest.json` - Memo PWA configuration (scope: `/memo/`)
- `memo/sw.js` - Memo Service Worker (caching, offline support)
- `sns-launcher/index.html` - SNS Launcher app
- `sns-launcher/manifest.json` - SNS Launcher PWA configuration (scope: `/sns-launcher/`)
- `sns-launcher/sw.js` - SNS Launcher Service Worker
- `podcast-studio/index.html` - Podcast Studio app (recording/editing via Web Audio API)
- `podcast-studio/manifest.json` - Podcast Studio PWA configuration (scope: `/podcast-studio/`)
- `podcast-studio/sw.js` - Podcast Studio Service Worker
- `スクショ/index.html` - Screenshot Studio app (capture, gallery, IndexedDB)
- `スクショ/manifest.json` - Screenshot Studio PWA configuration (scope: `./`, i.e. its own folder)
- `スクショ/sw.js` - Screenshot Studio Service Worker
- `video-player/index.html` - Video Player app (playlist, IndexedDB, resume position)
- `video-player/manifest.json` - Video Player PWA configuration (scope: `./`)
- `video-player/sw.js` - Video Player Service Worker (skips cross-origin/media requests)
- `tools/index.html` - Threadsデモ app (localStorage-backed, no login/sync)
- `tools/app.js` - localStorage CRUD helpers for tools/
- `tools/README.md` - Docs for tools/ (no setup required)
- `README.md` - User-facing docs

## PWA scope isolation

Each app must live in its own subdirectory with its own `manifest.json`/`sw.js`, and
`manifest.json`'s `scope` must not overlap with another app's. A PWA's manifest `scope`
(e.g. `/memo/`) is a URL prefix: navigating to any URL under it, from inside that app's
already-open standalone window, stays in the same window instead of launching as a
separate app. If two apps shared scope `/` at the repo root, opening one from inside the
other's installed window would just navigate in place rather than opening as a distinct
app. Do not add a new app directly at the repo root — always give it its own folder.

## Technical Stack

- **Frontend:** Vanilla JavaScript, HTML5, CSS3 (all apps; build-free single-file)
- **Storage:** IndexedDB / localStorage (browser local storage)
- **Deployment:** GitHub Pages
- **PWA:** manifest.json + Service Worker

## GitHub Pages Settings

Settings → Pages → Source: `main` branch, `/(root)` directory

## Deployment

Changes to `main` branch are automatically deployed via GitHub Pages within 2-5 minutes.

To deploy:
1. Make changes on feature branch
2. Create PR to main
3. Merge PR
4. Wait for deployment

### Auto-merge policy

For this repo, once a PR is opened and its changes have been verified (tests/manual
checks described in the PR body pass), merge it immediately without waiting for
separate user confirmation — this is standing authorization for this repo, not a
one-off approval. Still surface anything that needs human judgment (ambiguous specs,
destructive changes outside this repo, anything not already covered by the PR's own
verification) before merging.

After merging, poll the GitHub Actions "pages build and deployment" run for the merge
commit until it completes, then report the resulting live URL(s) to the user
automatically (no need to wait for them to ask "URL発行") — e.g.
`https://nono-6005.github.io/desktop-tutorial/memo/`,
`https://nono-6005.github.io/desktop-tutorial/sns-launcher/`, and
`https://nono-6005.github.io/desktop-tutorial/podcast-studio/`, adjusted to whatever
paths the merged change actually affects.

## Notes

- Service Worker caches pages from network first, falls back to cache if offline
- All user data stored locally on device (no cloud sync)
- Cache invalidation: rename cache in sw.js (e.g., v1 → v2)
