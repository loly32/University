// ==================== ПЛАВАЮЩЕЕ ОКНО ВИДЕО ====================
// Окно было открыто через window.open и живёт отдельно от главной страницы,
// поэтому видео продолжает работать при переходах по вкладкам сайта.
// Команды приходят через BroadcastChannel (резерв — событие storage).

const CHANNEL_NAME = 'zvuk-video-channel';

const host = document.getElementById('yt-host');
const placeholder = document.getElementById('float-placeholder');
const floatingTitle = document.getElementById('float-title');
const captionTrack = document.getElementById('caption-track');
const captionSource = document.getElementById('caption-source');
const dragHandle = document.getElementById('drag-handle');
const btnClose = document.getElementById('btn-close');
const btnHole = document.getElementById('btn-hole');
const btnPlayPause = document.getElementById('btn-playpause');
const btnReset = document.getElementById('btn-reset');

// YouTube IFrame API
let ytPlayer = null;
let ytReady = false;
let pendingVideoId = null;
let apiRequested = false;

function loadYouTubeApi() {
    if (apiRequested || window.YT) return;
    apiRequested = true;

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
}

window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('yt-host', {
        width: '100%',
        height: '100%',
        videoId: pendingVideoId || '',
        playerVars: {
            autoplay: 1,
            mute: 1,          // Клип без звука: играет аудиодорожка трека
            controls: 0,
            disablekb: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            iv_load_policy: 3,
            origin: window.location.origin
        },
        events: {
            onReady: () => {
                ytReady = true;
                if (pendingVideoId) {
                    ytPlayer.loadVideoById(pendingVideoId);
                    if (ytPlayer.mute) ytPlayer.mute();
                }
            },
            onStateChange: (event) => {
                if (event.data === 1) {
                    btnPlayPause.textContent = '❚❚';
                } else if (event.data === 2) {
                    btnPlayPause.textContent = '▶';
                }
            },
            onError: () => {
                showCaptionSource('клип недоступен');
                placeholder.querySelector('p').textContent =
                    'Клип недоступен для встраивания. Откройте его на YouTube.';
                placeholder.classList.remove('hidden');
            }
        }
    });
};

function showCaptionSource(text) {
    if (!captionSource) return;
    captionSource.textContent = text ? text.toUpperCase() : '';
    captionSource.style.display = text ? 'inline-block' : 'none';
}

// Показать клип по videoId
function showVideo(videoId, trackLabel, sourceLabel) {
    if (!videoId) {
        showNoClip(trackLabel);
        return;
    }

    pendingVideoId = videoId;

    if (captionTrack) captionTrack.textContent = trackLabel || '';
    showCaptionSource(sourceLabel || 'клип');

    if (!ytReady || !ytPlayer) {
        placeholder.querySelector('p').textContent = 'Загрузка клипа...';
        placeholder.classList.remove('hidden');
        loadYouTubeApi();
        return;
    }

    placeholder.classList.add('hidden');
    const current = ytPlayer.getVideoData ? ytPlayer.getVideoData().video_id : null;
    if (current === videoId) {
        ytPlayer.playVideo();
    } else {
        ytPlayer.loadVideoById(videoId);
    }
    if (ytPlayer.mute) ytPlayer.mute();
}

// Заглушка, если клипа нет
function showNoClip(trackLabel) {
    if (captionTrack) captionTrack.textContent = trackLabel || 'Трек не выбран';
    showCaptionSource('');
    placeholder.querySelector('p').textContent =
        'Для этого трека клип не найден. Видео выключено.';
    placeholder.classList.remove('hidden');
    if (ytPlayer && ytReady && ytPlayer.pauseVideo) {
        ytPlayer.pauseVideo();
    }
}

// ==================== ПЕРЕТАСКИВАНИЕ ОКНА ====================
// Окно открыто как отдельное окно браузера (window.open), поэтому
// перетаскиваем его за заголовок через window.moveTo.
let isDragging = false;
let startX = 0;
let startY = 0;
let startLeft = 0;
let startTop = 0;

dragHandle.addEventListener('mousedown', (event) => {
    if (event.target.closest('button')) return;
    isDragging = true;
    dragHandle.classList.add('dragging');
    startX = event.screenX;
    startY = event.screenY;
    startLeft = window.screenX;
    startTop = window.screenY;
    event.preventDefault();
});

document.addEventListener('mousemove', (event) => {
    if (!isDragging) return;
    const dx = event.screenX - startX;
    const dy = event.screenY - startY;
    try {
        window.moveTo(startLeft + dx, startTop + dy);
    } catch (err) {
        // Некоторые браузеры запрещают программное перемещение окна
    }
});

document.addEventListener('mouseup', () => {
    if (!isDragging) return;
    isDragging = false;
    dragHandle.classList.remove('dragging');
});

btnClose.addEventListener('click', () => window.close());

btnHole.addEventListener('click', () => {
    window.focus();
    btnHole.classList.toggle('active');
});

btnPlayPause.addEventListener('click', () => {
    if (!ytPlayer || !ytReady) return;
    const state = ytPlayer.getPlayerState();
    if (state === 1) {
        ytPlayer.pauseVideo();
        btnPlayPause.textContent = '▶';
    } else {
        ytPlayer.playVideo();
        btnPlayPause.textContent = '❚❚';
    }
});

btnReset.addEventListener('click', () => {
    try {
        window.moveTo(80, 80);
    } catch (err) {
        // ignore
    }
});

// ==================== ПРИЁМ КОМАНД ОТ ГЛАВНОЙ СТРАНИЦЫ ====================
const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL_NAME) : null;

function handleMessage(data) {
    if (!data || !data.type) return;

    switch (data.type) {
        case 'load-clip':
            floatingTitle.textContent = data.track || 'Видеоряд трека';
            showVideo(data.videoId, data.track, data.source);
            break;
        case 'no-clip':
            floatingTitle.textContent = 'Видеоряд трека';
            showNoClip(data.track);
            break;
        case 'pause-clip':
            if (ytPlayer && ytReady) ytPlayer.pauseVideo();
            break;
        case 'play-clip':
            if (ytPlayer && ytReady) ytPlayer.playVideo();
            break;
        default:
            break;
    }
}

if (channel) {
    channel.onmessage = (event) => handleMessage(event.data);
}

// Резервный канал связи
window.addEventListener('storage', (event) => {
    if (event.key !== 'zvuk-video-state' || !event.newValue) return;
    try {
        handleMessage(JSON.parse(event.newValue));
    } catch (err) {
        // ignore parse errors
    }
});

// Сообщаем главной странице, что окно готово к работе
window.addEventListener('load', () => {
    if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: 'player-ready' }, '*');
    }

    // Пробуем взять последнее состояние клипа (если главная уже его передала)
    try {
        const last = JSON.parse(localStorage.getItem('zvuk-video-state') || 'null');
        if (last) handleMessage(last);
    } catch (err) {
        // ignore
    }
});

