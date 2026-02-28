/* ================================================================
   YouTube Video Downloader — Background Service Worker
   Intercepts googlevideo.com requests to capture video/audio streams.
   ================================================================ */

// ── Store intercepted streams per tab ────────────────────────────────
// tabId -> { video: Map<itag, info>, audio: Map<itag, info>, title }
const streamStore = new Map();

// ── YouTube itag quality mapping ─────────────────────────────────────
const ITAG_INFO = {
    // Video + Audio (progressive)
    18: { label: '360p', type: 'video+audio', container: 'mp4', quality: 360 },
    22: { label: '720p', type: 'video+audio', container: 'mp4', quality: 720 },
    // Video only (adaptive)
    133: { label: '240p', type: 'video', container: 'mp4', quality: 240 },
    134: { label: '360p', type: 'video', container: 'mp4', quality: 360 },
    135: { label: '480p', type: 'video', container: 'mp4', quality: 480 },
    136: { label: '720p', type: 'video', container: 'mp4', quality: 720 },
    137: { label: '1080p', type: 'video', container: 'mp4', quality: 1080 },
    298: { label: '720p60', type: 'video', container: 'mp4', quality: 720 },
    299: { label: '1080p60', type: 'video', container: 'mp4', quality: 1080 },
    264: { label: '1440p', type: 'video', container: 'mp4', quality: 1440 },
    266: { label: '2160p', type: 'video', container: 'mp4', quality: 2160 },
    160: { label: '144p', type: 'video', container: 'mp4', quality: 144 },
    // VP9 video
    242: { label: '240p', type: 'video', container: 'webm', quality: 240 },
    243: { label: '360p', type: 'video', container: 'webm', quality: 360 },
    244: { label: '480p', type: 'video', container: 'webm', quality: 480 },
    247: { label: '720p', type: 'video', container: 'webm', quality: 720 },
    248: { label: '1080p', type: 'video', container: 'webm', quality: 1080 },
    271: { label: '1440p', type: 'video', container: 'webm', quality: 1440 },
    313: { label: '2160p', type: 'video', container: 'webm', quality: 2160 },
    302: { label: '720p60', type: 'video', container: 'webm', quality: 720 },
    303: { label: '1080p60', type: 'video', container: 'webm', quality: 1080 },
    308: { label: '1440p60', type: 'video', container: 'webm', quality: 1440 },
    315: { label: '2160p60', type: 'video', container: 'webm', quality: 2160 },
    // AV1 video
    394: { label: '144p', type: 'video', container: 'mp4', quality: 144, codec: 'av1' },
    395: { label: '240p', type: 'video', container: 'mp4', quality: 240, codec: 'av1' },
    396: { label: '360p', type: 'video', container: 'mp4', quality: 360, codec: 'av1' },
    397: { label: '480p', type: 'video', container: 'mp4', quality: 480, codec: 'av1' },
    398: { label: '720p', type: 'video', container: 'mp4', quality: 720, codec: 'av1' },
    399: { label: '1080p', type: 'video', container: 'mp4', quality: 1080, codec: 'av1' },
    400: { label: '1440p', type: 'video', container: 'mp4', quality: 1440, codec: 'av1' },
    401: { label: '2160p', type: 'video', container: 'mp4', quality: 2160, codec: 'av1' },
    // Audio only
    139: { label: '48kbps', type: 'audio', container: 'm4a', quality: 48 },
    140: { label: '128kbps', type: 'audio', container: 'm4a', quality: 128 },
    141: { label: '256kbps', type: 'audio', container: 'm4a', quality: 256 },
    171: { label: '128kbps', type: 'audio', container: 'webm', quality: 128 },
    172: { label: '256kbps', type: 'audio', container: 'webm', quality: 256 },
    249: { label: '50kbps', type: 'audio', container: 'webm', quality: 50, codec: 'opus' },
    250: { label: '70kbps', type: 'audio', container: 'webm', quality: 70, codec: 'opus' },
    251: { label: '160kbps', type: 'audio', container: 'webm', quality: 160, codec: 'opus' },
};

// ── Parse URL parameters ─────────────────────────────────────────────

function parseVideoUrl(url) {
    try {
        const u = new URL(url);
        const itag = u.searchParams.get('itag');
        const range = u.searchParams.get('range');
        const clen = u.searchParams.get('clen');
        const mime = u.searchParams.get('mime') || '';

        return { itag: itag ? parseInt(itag) : null, range, clen, mime, url };
    } catch {
        return null;
    }
}

// ── Intercept googlevideo.com requests ───────────────────────────────

chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
        const tabId = details.tabId;
        if (tabId < 0) return;

        const parsed = parseVideoUrl(details.url);
        if (!parsed || !parsed.itag) return;

        const info = ITAG_INFO[parsed.itag];
        if (!info) return; // Unknown itag

        // Only capture the first request (range=0-xxx or no range)
        // to get the full URL, not subsequent range requests
        if (parsed.range && !parsed.range.startsWith('0-') && !parsed.range.startsWith('0,')) {
            // Still update if we don't have this itag yet
            if (!streamStore.has(tabId)) return;
            const store = streamStore.get(tabId);
            const key = info.type === 'audio' ? 'audio' : 'video';
            if (store[key].has(parsed.itag)) return;
        }

        if (!streamStore.has(tabId)) {
            streamStore.set(tabId, { video: new Map(), audio: new Map(), title: '', videoId: '' });
        }

        const store = streamStore.get(tabId);

        // Build a clean download URL (remove range param for full download)
        let downloadUrl = details.url;
        try {
            const u = new URL(details.url);
            u.searchParams.delete('range');
            downloadUrl = u.toString();
        } catch { }

        const streamInfo = {
            itag: parsed.itag,
            ...info,
            size: parsed.clen ? parseInt(parsed.clen) : 0,
            downloadUrl,
            originalUrl: details.url,
        };

        if (info.type === 'audio') {
            store.audio.set(parsed.itag, streamInfo);
        } else {
            store.video.set(parsed.itag, streamInfo);
        }

        // Update badge
        const totalStreams = store.video.size + store.audio.size;
        chrome.action.setBadgeText({ text: String(totalStreams), tabId });
        chrome.action.setBadgeBackgroundColor({ color: '#FF0000', tabId });

        console.log(`[YT DL] Captured itag ${parsed.itag} (${info.label} ${info.type}) for tab ${tabId}`);
    },
    { urls: ["*://*.googlevideo.com/*"] }
);

// ── Also capture content-length from response headers ────────────────

chrome.webRequest.onHeadersReceived.addListener(
    (details) => {
        const tabId = details.tabId;
        if (tabId < 0 || !streamStore.has(tabId)) return;

        const parsed = parseVideoUrl(details.url);
        if (!parsed || !parsed.itag) return;

        const info = ITAG_INFO[parsed.itag];
        if (!info) return;

        const contentLength = details.responseHeaders?.find(
            h => h.name.toLowerCase() === 'content-length'
        )?.value;

        if (contentLength) {
            const store = streamStore.get(tabId);
            const key = info.type === 'audio' ? 'audio' : 'video';
            const stream = store[key].get(parsed.itag);
            if (stream && !stream.size) {
                stream.size = parseInt(contentLength);
            }
        }
    },
    { urls: ["*://*.googlevideo.com/*"] },
    ["responseHeaders"]
);

// ── Clean up on tab close / navigate ─────────────────────────────────

chrome.tabs.onRemoved.addListener((tabId) => {
    streamStore.delete(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.url) {
        streamStore.delete(tabId);
        chrome.action.setBadgeText({ text: '', tabId });
    }
});

// ── Message handler for popup / content script ───────────────────────

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_STREAMS') {
        const tabId = message.tabId;
        const store = streamStore.get(tabId);

        if (!store) {
            sendResponse({ videos: [], audios: [], title: '' });
            return true;
        }

        // Convert Maps to sorted arrays
        const videos = Array.from(store.video.values())
            .sort((a, b) => b.quality - a.quality);

        const audios = Array.from(store.audio.values())
            .sort((a, b) => b.quality - a.quality);

        sendResponse({
            videos,
            audios,
            title: store.title,
            videoId: store.videoId,
        });
        return true;
    }

    if (message.type === 'SET_VIDEO_INFO') {
        const tabId = sender.tab?.id;
        if (tabId && streamStore.has(tabId)) {
            const store = streamStore.get(tabId);
            if (message.title) store.title = message.title;
            if (message.videoId) store.videoId = message.videoId;
        }
    }

    if (message.type === 'DOWNLOAD') {
        const { url, filename } = message;
        chrome.downloads.download({
            url,
            filename: filename || 'youtube_video.mp4',
            saveAs: true,
        }, (downloadId) => {
            sendResponse({ success: !!downloadId, downloadId });
        });
        return true;
    }
});
