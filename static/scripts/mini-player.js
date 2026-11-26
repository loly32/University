// ==================== МИНИ-ПЛЕЕР НА КАЖДОЙ СТРАНИЦЕ ====================
// Показывает полосу воспроизведения и управляет текущим треком,
// поэтому при переходе между страницами сайта музыка продолжается.

(function () {
    const STATE_KEY = 'zvuk-player-state';

    function readState() {
        try {
            return JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
        } catch (e) {
            return null;
        }
    }

    function writeState(state) {
        try {
            state.savedAt = Date.now();
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
        } catch (e) {
            // ignore
        }
        if (window.ZvukPlayer && window.ZvukPlayer.channel) {
            window.ZvukPlayer.channel.postMessage({ type: 'state', state: state });
        }
    }

    function formatTime(sec) {
        if (isNaN(sec) || sec < 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function buildBar() {
        const bar = document.createElement('div');
        bar.className = 'global-mini-player active';
        bar.innerHTML = `
            <div class="gmp-info">
                <div class="gmp-cover">♪</div>
                <div class="gmp-text">
                    <h4 id="gmp-title">Ничего не играет</h4>
                    <p id="gmp-artist">Выберите трек на главной</p>
                </div>
            </div>
            <div class="gmp-center">
                <button type="button" class="gmp-btn" id="gmp-toggle">▶</button>
                <div class="gmp-progress">
                    <span class="gmp-time" id="gmp-current">0:00</span>
                    <input type="range" id="gmp-range" min="0" max="100" value="0">
                    <span class="gmp-time" id="gmp-total">0:00</span>
                </div>
            </div>
            <div class="gmp-actions">
                <button type="button" class="gmp-link" id="gmp-open">К плееру</button>
            </div>
        `;
        document.body.appendChild(bar);
        return bar;
    }

    function init() {
        // На главной странице своя панель — не дублируем
        if (document.getElementById('bottom-player')) return;

        const state = readState();
        if (!state || !state.src) return;

        buildBar();

        const audio = new Audio();
        audio.src = state.src;
        audio.volume = 0.7;
        audio.preload = 'metadata';

        const titleEl = document.getElementById('gmp-title');
        const artistEl = document.getElementById('gmp-artist');
        const toggleEl = document.getElementById('gmp-toggle');
        const rangeEl = document.getElementById('gmp-range');
        const currentEl = document.getElementById('gmp-current');
        const totalEl = document.getElementById('gmp-total');

        titleEl.textContent = state.title || 'Трек';
        artistEl.textContent = state.artist || '';

        const elapsed = state.playing ? (Date.now() - (state.savedAt || Date.now())) / 1000 : 0;
        const startAt = (state.time || 0) + elapsed;

        audio.addEventListener('loadedmetadata', () => {
            if (startAt && startAt < audio.duration) {
                audio.currentTime = startAt;
            }
            totalEl.textContent = formatTime(audio.duration);
        }, { once: true });

        function persist(playing) {
            const s = readState() || {};
            writeState({
                ...s,
                src: state.src,
                time: audio.currentTime,
                playing: playing
            });
        }

        toggleEl.addEventListener('click', () => {
            if (audio.paused) {
                audio.play().then(() => {
                    toggleEl.textContent = '❚❚';
                    persist(true);
                }).catch(() => {});
            } else {
                audio.pause();
                toggleEl.textContent = '▶';
                persist(false);
            }
        });

        audio.addEventListener('timeupdate', () => {
            if (!isNaN(audio.duration) && audio.duration > 0) {
                rangeEl.value = (audio.currentTime / audio.duration) * 100;
                currentEl.textContent = formatTime(audio.currentTime);
            }
        });

        rangeEl.addEventListener('input', () => {
            if (!isNaN(audio.duration)) {
                audio.currentTime = (rangeEl.value / 100) * audio.duration;
                persist(!audio.paused);
            }
        });

        audio.addEventListener('ended', () => {
            toggleEl.textContent = '▶';
            persist(false);
        });

        document.getElementById('gmp-open').addEventListener('click', () => {
            window.location.href = 'index.html';
        });

        // Продолжаем воспроизведение, если трек играл
        if (state.playing) {
            audio.play()
                .then(() => { toggleEl.textContent = '❚❚'; })
                .catch(() => { toggleEl.textContent = '▶'; });
        }

        // Синхронизация при смене трека на главной
        if (window.ZvukPlayer && window.ZvukPlayer.channel) {
            window.ZvukPlayer.channel.onmessage = (event) => {
                const data = event.data || {};
                if (data.type !== 'state' || !data.state) return;
                if (data.state.src !== audio.getAttribute('src')) {
                    audio.pause();
                    audio.src = data.state.src;
                    titleEl.textContent = data.state.title || '';
                    artistEl.textContent = data.state.artist || '';
                    audio.load();
                    if (data.state.playing) {
                        audio.play().then(() => { toggleEl.textContent = '❚❚'; }).catch(() => {});
                    }
                }
            };
        }

        // Регулярно сохраняем позицию
        setInterval(() => persist(!audio.paused), 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

