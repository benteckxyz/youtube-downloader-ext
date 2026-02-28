# ▶️ YouTube Video Downloader — Chrome/Edge Extension

A lightweight Chrome/Edge extension that captures and downloads videos from **YouTube** with one click.

## ✨ Features

- 🔍 **Auto-detect** video & audio streams as they load
- 📊 **All qualities** — 144p, 360p, 720p, 1080p, 1440p, 4K
- 🎵 **Audio download** — extract audio in M4A or OPUS format
- 📦 **Multiple codecs** — MP4, WebM, AV1
- ⬇️ **One-click download** from the popup
- 🎬 **Download button** injected on the video player & action bar
- 🌙 **Dark themed** popup matching YouTube's design
- 🛡️ **Privacy-first** — no data sent anywhere, everything runs locally

## 📦 Installation

1. **Download** or clone this repository
2. Open **Chrome** → `chrome://extensions` (or **Edge** → `edge://extensions`)
3. Enable **Developer mode** (toggle in top-right corner)
4. Click **Load unpacked** → select this folder
5. The ▶️ icon appears in your toolbar

## 🚀 How to Use

1. Go to any YouTube video
2. **Play the video** — the extension automatically captures all streams
3. Click the ▶️ extension icon in the toolbar
4. Browse available streams in the **Video** / **Audio** tabs
5. Click **Save** on the quality you want

## 🎯 Stream Types

| Type | Description |
|---|---|
| 🎬 **Video + Audio** | Complete file (360p, 720p) — ready to play |
| 🎥 **Video only** | Higher quality (1080p, 4K) but no audio track |
| 🎵 **Audio only** | M4A or OPUS audio extraction |

> **Tip:** For the best experience, download a "Video + Audio" stream. "Video only" streams need to be merged with audio using tools like FFmpeg.

## 🛠️ How It Works

| Component | Purpose |
|---|---|
| `background.js` | Intercepts `googlevideo.com` CDN requests, parses itag parameters to identify quality/codec |
| `content.js` | Extracts video title, injects download buttons on the player and action bar |
| `popup.html/js` | Tabbed UI showing all captured streams with quality badges and download buttons |

## 📋 Requirements

- Chrome 88+ or Edge 88+ (Manifest V3 support)
- No additional software needed

## ⚠️ Disclaimer

This extension is for personal use only. Please respect YouTube's Terms of Service and content creators' rights.

## 📄 License

MIT
