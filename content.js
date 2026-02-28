/* ================================================================
   YouTube Video Downloader — Content Script
   Runs on youtube.com to extract video title and metadata.
   ================================================================ */

(function () {
    'use strict';

    // ── Extract video info and send to background ──────────────────────

    function sendVideoInfo() {
        // Get video title
        const titleEl = document.querySelector(
            'h1.ytd-watch-metadata yt-formatted-string, ' +
            '#title h1 yt-formatted-string, ' +
            'h1.title'
        );
        const title = titleEl?.textContent?.trim() || document.title?.replace(' - YouTube', '').trim() || '';

        // Get video ID from URL
        const urlParams = new URLSearchParams(window.location.search);
        const videoId = urlParams.get('v') || '';

        if (title || videoId) {
            chrome.runtime.sendMessage({
                type: 'SET_VIDEO_INFO',
                title,
                videoId,
            });
        }
    }

    // ── Inject floating download button ────────────────────────────────

    function injectButton() {
        // Only on watch pages
        if (!location.pathname.includes('/watch')) return;

        // Don't duplicate
        if (document.querySelector('.ytdl-floating-btn')) return;

        // Find the player area
        const player = document.querySelector('#movie_player, .html5-video-player');
        if (!player) return;

        const btn = document.createElement('button');
        btn.className = 'ytdl-floating-btn';
        btn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
        <polyline points="7 10 12 15 17 10"/>
        <line x1="12" y1="15" x2="12" y2="3"/>
      </svg>
    `;
        btn.title = 'Download this video';

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            // Open the extension popup programmatically isn't possible,
            // so show a toast telling user to click the extension icon
            showToast('Click the YouTube DL extension icon in the toolbar to download');
        });

        player.style.position = 'relative';
        player.appendChild(btn);
    }

    // ── Also inject a button in the action bar below video ─────────────

    function injectActionButton() {
        if (!location.pathname.includes('/watch')) return;
        if (document.querySelector('.ytdl-action-btn')) return;

        // Find the actions container (#top-level-buttons-computed or similar)
        const actions = document.querySelector(
            '#actions ytd-menu-renderer, ' +
            '#top-level-buttons-computed, ' +
            'ytd-menu-renderer.ytd-watch-metadata'
        );
        if (!actions) return;

        const btn = document.createElement('button');
        btn.className = 'ytdl-action-btn';
        btn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
        <polyline points="7 10 12 15 17 10"/>
        <line x1="12" y1="15" x2="12" y2="3"/>
      </svg>
      <span>Download</span>
    `;
        btn.title = 'Download with YT Downloader';

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            showToast('Click the YT DL extension icon ⬇️ in the toolbar');
        });

        actions.prepend(btn);
    }

    // ── Toast notification ─────────────────────────────────────────────

    function showToast(msg) {
        let toast = document.querySelector('.ytdl-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'ytdl-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 3000);
    }

    // ── Initialize ─────────────────────────────────────────────────────

    function init() {
        sendVideoInfo();
        setTimeout(injectButton, 2000);
        setTimeout(injectActionButton, 3000);
    }

    // Run on load
    setTimeout(init, 1500);

    // Re-run on SPA navigation
    let lastUrl = location.href;
    const navObserver = new MutationObserver(() => {
        if (location.href !== lastUrl) {
            lastUrl = location.href;
            // Clean up old buttons
            document.querySelectorAll('.ytdl-floating-btn, .ytdl-action-btn').forEach(el => el.remove());
            setTimeout(init, 2000);
        }
    });

    navObserver.observe(document.body, { childList: true, subtree: true });
})();
