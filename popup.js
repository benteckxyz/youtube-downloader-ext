/* ================================================================
   YouTube Video Downloader — Popup Logic
   Shows captured video/audio streams with download options.
   ================================================================ */

const $content = document.getElementById('content');

function humanSize(bytes) {
    if (!bytes) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    while (bytes >= 1024 && i < units.length - 1) { bytes /= 1024; i++; }
    return `${bytes.toFixed(1)} ${units[i]}`;
}

function sanitize(name) {
    return name.replace(/[<>:"/\\|?*]/g, '_').substring(0, 80) || 'youtube_video';
}

function badgeClass(container, codec) {
    if (codec === 'av1') return 'badge-av1';
    if (container === 'webm') return 'badge-webm';
    if (container === 'm4a') return 'badge-m4a';
    return 'badge-mp4';
}

function badgeText(container, codec) {
    if (codec === 'av1') return 'AV1';
    if (codec === 'opus') return 'OPUS';
    return container.toUpperCase();
}

async function init() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url?.includes('youtube.com')) {
        showNotYouTube();
        return;
    }

    chrome.runtime.sendMessage({ type: 'GET_STREAMS', tabId: tab.id }, (response) => {
        if (chrome.runtime.lastError || !response) {
            showEmpty();
            return;
        }

        const { videos, audios, title } = response;

        if (videos.length === 0 && audios.length === 0) {
            showEmpty(title);
            return;
        }

        render(videos, audios, title);
    });
}

function showNotYouTube() {
    $content.innerHTML = `
    <div class="not-yt">
      <div class="not-yt__icon">🌐</div>
      <div class="not-yt__title">Not a YouTube Page</div>
      <div class="not-yt__desc">Open a video on <strong>youtube.com</strong> to use this extension.</div>
    </div>
  `;
}

function showEmpty(title) {
    $content.innerHTML = `
    ${title ? `<div class="video-title"><span class="video-title__icon">🎬</span>${title}</div>` : ''}
    <div class="empty">
      <div class="empty__icon">📺</div>
      <div class="empty__title">No Streams Detected Yet</div>
      <div class="empty__desc">
        Play the video first.<br>Streams are captured as they load.
      </div>
    </div>
  `;
}

function render(videos, audios, title) {
    // Separate progressive (video+audio) from adaptive
    const progressive = videos.filter(v => v.type === 'video+audio');
    const adaptive = videos.filter(v => v.type === 'video');

    let html = '';

    // Title
    if (title) {
        html += `<div class="video-title"><span class="video-title__icon">🎬</span>${title}</div>`;
    }

    // Tabs
    html += `
    <div class="tabs">
      <button class="tab active" data-tab="all" id="tab-all">
        All <span class="tab__count">${progressive.length + adaptive.length + audios.length}</span>
      </button>
      <button class="tab" data-tab="video" id="tab-video">
        Video <span class="tab__count">${progressive.length + adaptive.length}</span>
      </button>
      <button class="tab" data-tab="audio" id="tab-audio">
        Audio <span class="tab__count">${audios.length}</span>
      </button>
    </div>
  `;

    // ── Progressive (video + audio combined) ─────
    if (progressive.length > 0) {
        html += `<div class="stream-list" data-section="all video">`;
        for (const s of progressive) {
            html += streamItemHtml(s, title, '🎬', 'Video + Audio');
        }
        html += `</div>`;
    }

    // ── Adaptive video only ──────────────────────
    if (adaptive.length > 0) {
        html += `<div class="stream-list" data-section="all video">`;
        for (const s of adaptive) {
            html += streamItemHtml(s, title, '🎥', 'Video only');
        }
        html += `</div>`;
    }

    // ── Audio only ───────────────────────────────
    if (audios.length > 0) {
        html += `<div class="stream-list" data-section="all audio">`;
        for (const s of audios) {
            html += streamItemHtml(s, title, '🎵', 'Audio only');
        }
        html += `</div>`;
    }

    // Info note
    html += `
    <div class="info-note">
      <strong>Note:</strong> "Video only" streams don't include audio.<br>
      Download a "Video + Audio" stream for a complete file.
    </div>
  `;

    $content.innerHTML = html;

    // ── Tab switching ──────────────────
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const filter = tab.dataset.tab;
            document.querySelectorAll('.stream-list').forEach(list => {
                const sections = list.dataset.section || '';
                if (filter === 'all' || sections.includes(filter)) {
                    list.classList.remove('hidden');
                } else {
                    list.classList.add('hidden');
                }
            });
        });
    });

    // ── Download buttons ───────────────
    document.querySelectorAll('.stream-item__btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const url = decodeURIComponent(btn.dataset.url);
            const filename = decodeURIComponent(btn.dataset.filename);

            btn.innerHTML = '⏳ Starting...';
            btn.disabled = true;

            chrome.runtime.sendMessage({
                type: 'DOWNLOAD',
                url,
                filename,
            }, (resp) => {
                if (resp?.success) {
                    btn.innerHTML = '✓ Done';
                    btn.classList.add('success');
                } else {
                    btn.innerHTML = '✕ Failed';
                    btn.disabled = false;
                }
            });
        });
    });
}

function streamItemHtml(s, title, icon, typeLabel) {
    const ext = s.container || 'mp4';
    const filename = sanitize(title) + '.' + ext;
    const sizeText = s.size ? humanSize(s.size) : '';

    return `
    <div class="stream-item">
      <div class="stream-item__quality">${s.label}</div>
      <div class="stream-item__meta">
        <div class="stream-item__type">${icon} ${typeLabel}</div>
        ${sizeText ? `<div class="stream-item__size">${sizeText}</div>` : ''}
      </div>
      <span class="stream-item__badge ${badgeClass(s.container, s.codec)}">${badgeText(s.container, s.codec)}</span>
      <button class="stream-item__btn" data-url="${encodeURIComponent(s.downloadUrl)}" data-filename="${encodeURIComponent(filename)}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        Save
      </button>
    </div>
  `;
}

init();
