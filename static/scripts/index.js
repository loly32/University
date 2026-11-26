document.addEventListener('DOMContentLoaded', () => {
    const audio = document.getElementById('global-audio');
    const trackItems = document.querySelectorAll('.track-item');

    // Элементы нижней панели управления
    const bottomPlayer = document.getElementById('bottom-player');
    const playerPlayBtn = document.getElementById('player-play-btn');
    const playerTitle = document.getElementById('player-title');
    const playerArtist = document.getElementById('player-artist');
    const playerProgress = document.getElementById('player-progress');
    const playerCurrentTime = document.getElementById('player-current-time');
    const playerTotalTime = document.getElementById('player-total-time');
    const playerVolume = document.getElementById('player-volume');

    // Элементы поиска
    const searchInput = document.getElementById('track-search');
    const searchBar = document.querySelector('.search-bar');
    const searchClear = document.getElementById('search-clear');
    const searchEmpty = document.getElementById('search-empty');
    const tracksCounter = document.getElementById('tracks-counter');

    // Элементы панели видео (над галереей)
    const videoStage = document.getElementById('video-stage');
    const videoPlaceholder = document.getElementById('video-placeholder');
    const videoNowTitle = document.getElementById('video-now-title');
    const videoSrcBadge = document.getElementById('video-src-badge');
    const videoPopoutBtn = document.getElementById('video-popout');

    // Текущий выбранный трек (нужен для синхронизации видео)
    let currentTrack = null;

    // Встроенный плеер клипа и отдельное окно
    let miniYtPlayer = null;
    let miniYtReady = false;
    let pendingMiniVideoId = null;
    let miniApiRequested = false;
    let videoWindow = null;

    const CHANNEL_NAME = 'zvuk-video-channel';
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL_NAME) : null;
    const STATE_KEY = 'zvuk-player-state';
    const VIDEO_STATE_KEY = 'zvuk-video-state';

    // Форматирование времени
    function formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }

    // ==================== ПОИСК ПО ТРЕКАМ ====================
    function applySearch() {
        const query = searchInput.value.trim().toLowerCase();
        let visibleCount = 0;

        trackItems.forEach(item => {
            const title = item.querySelector('.track-details h4').textContent.toLowerCase();
            const artist = item.querySelector('.track-details p').textContent.toLowerCase();
            const matches = title.includes(query) || artist.includes(query);

            item.classList.toggle('hidden', !matches);
            if (matches) visibleCount++;
        });

        searchBar.classList.toggle('has-value', query.length > 0);
        searchEmpty.classList.toggle('visible', visibleCount === 0);
        tracksCounter.textContent = `Найдено треков: ${visibleCount}`;
    }

    searchInput.addEventListener('input', applySearch);

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        applySearch();
        searchInput.focus();
    });

    tracksCounter.textContent = `Всего треков: ${trackItems.length}`;

    // ==================== ПАНЕЛЬ КЛИПА (YouTube, без звука) ====================
    // Когда отдельное окно видео сообщает о готовности — передаём ему текущий клип
    window.addEventListener('message', (event) => {
        if (!event.data || event.data.type !== 'player-ready') return;
        if (!currentTrack) return;

        const videoId = currentTrack.getAttribute('data-video');
        const title = `${currentTrack.querySelector('.track-details h4').textContent} — ${currentTrack.querySelector('.track-details p').textContent}`;
        const source = currentTrack.getAttribute('data-video-source');

        notifyVideoWindow(videoId
            ? { type: 'load-clip', videoId, track: title, source }
            : { type: 'no-clip', track: title });
    });

    function revealPlaceholder(message) {
        videoPlaceholder.querySelector('p').textContent = message;
        videoPlaceholder.classList.remove('hidden');
    }

    // Загружаем IFrame API YouTube один раз
    function loadYouTubeApi() {
        if (miniApiRequested || window.YT) return;
        miniApiRequested = true;

        const script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = () => {
            // API недоступен — используем прямое встраивание iframe
            buildPlainIframe();
        };
        document.head.appendChild(script);
    }

    // Прямое встраивание (без API): всегда срабатывает
    function buildPlainIframe(videoId) {
        const host = document.getElementById('mini-yt-host');
        if (!host) return;

        const id = videoId || pendingMiniVideoId || '';
        if (!id) return;

        pendingMiniVideoId = id;

        host.innerHTML = '';
        const iframe = document.createElement('iframe');
        iframe.width = '100%';
        iframe.height = '100%';
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=1&rel=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(window.location.origin)}`;
        host.appendChild(iframe);

        videoPlaceholder.classList.add('hidden');
        miniYtReady = true;
        miniYtPlayer = null;
    }

    // Вызывается самим YouTube после загрузки API
    window.onYouTubeIframeAPIReady = function () {
        miniYtPlayer = new YT.Player('mini-yt-host', {
            width: '100%',
            height: '100%',
            videoId: '',
            playerVars: {
                autoplay: 0,
                mute: 1,          // Клип без звука — играет аудиодорожка
                controls: 1,
                modestbranding: 1,
                rel: 0,
                playsinline: 1,
                iv_load_policy: 3,
                origin: window.location.origin
            },
            events: {
                onReady: () => {
                    miniYtReady = true;
                    if (pendingMiniVideoId) {
                        miniYtPlayer.loadVideoById(pendingMiniVideoId);
                        miniYtPlayer.mute();
                    }
                },
                onError: () => {
                    revealPlaceholder('Клип недоступен для встраивания. Откройте видео на YouTube.');
                }
            }
        });
    };

    // Показать клип текущего трека во встроенной панели
    function setVideoSource(videoId, caption, sourceLabel) {
        loadClip(videoId, caption, sourceLabel);
    }

    // Загрузка клипа с ожиданием готовности (для синхронного старта с музыкой)
    function loadClip(videoId, caption, sourceLabel) {
        return new Promise((resolve) => {
            if (!videoId) {
                videoStage.classList.remove('active');
                videoNowTitle.textContent = 'Видео не выбрано';
                videoSrcBadge.textContent = '';
                revealPlaceholder('Для этого трека клип не найден. Звучит только аудиодорожка.');
                resolve(false);
                return;
            }

            videoStage.classList.add('active');
            videoNowTitle.textContent = caption;
            videoSrcBadge.textContent = sourceLabel ? sourceLabel.toUpperCase() : '';

            // Внедряем клип напрямую — без задержек на API
            buildPlainIframe(videoId);
            resolve(true);
        });
    }

    function applyClip(videoId, resolve) {
        // Резервный путь (используется, если был создан плеер через API)
        videoPlaceholder.classList.add('hidden');

        if (!miniYtPlayer || typeof miniYtPlayer.loadVideoById !== 'function') {
            buildPlainIframe(videoId);
            resolve(true);
            return;
        }

        try {
            miniYtPlayer.loadVideoById(videoId);
            miniYtPlayer.mute();
        } catch (e) {
            buildPlainIframe(videoId);
        }
        resolve(true);
    }

    function applyClip(videoId, resolve) {
        videoPlaceholder.classList.add('hidden');

        // Плеер ещё не готов — просто загружаем ролик
        if (!miniYtPlayer || typeof miniYtPlayer.getVideoData !== 'function') {
            miniYtPlayer.loadVideoById(videoId);
            resolve(true);
            return;
        }

        const current = miniYtPlayer.getVideoData() ? miniYtPlayer.getVideoData().video_id : null;

        if (current === videoId) {
            miniYtPlayer.mute();
            miniYtPlayer.seekTo(0, true);
            resolve(true);
            return;
        }

        // Ждём события готовности нового ролика, чтобы стартовать синхронно
        let settled = false;
        const done = () => {
            if (settled) return;
            settled = true;
            try { miniYtPlayer.mute(); } catch (e) { /* ignore */ }
            resolve(true);
        };

        try {
            miniYtPlayer.addEventListener('onStateChange', function handler(event) {
                // 1 = playing, 3 = buffering, 5 = cued
                if ([1, 3, 5].includes(event.data)) {
                    miniYtPlayer.removeEventListener('onStateChange', handler);
                    done();
                }
            });
        } catch (e) {
            // ignore
        }

        miniYtPlayer.loadVideoById(videoId);

        // Страховка: не ждём дольше 2.5 секунд
        setTimeout(done, 2500);
    }


    function playVideo() {
        // Клип уже запускается через autoplay=1&mute=1 при встраивании
        if (miniYtPlayer && typeof miniYtPlayer.playVideo === 'function') {
            try {
                miniYtPlayer.mute();
                miniYtPlayer.playVideo();
            } catch (e) { /* ignore */ }
        }
    }

    function pauseVideo() {
        if (miniYtPlayer && typeof miniYtPlayer.pauseVideo === 'function') {
            try {
                miniYtPlayer.pauseVideo();
            } catch (e) { /* ignore */ }
        }
    }

    // Сообщаем отдельному окну (если открыто), что показать / остановить
    function notifyVideoWindow(payload) {
        if (channel) {
            channel.postMessage(payload);
        }
        try {
            localStorage.setItem(VIDEO_STATE_KEY, JSON.stringify(payload));
        } catch (err) {
            // localStorage может быть недоступен
        }
    }

    videoPopoutBtn.addEventListener('click', () => {
        const track = currentTrack;
        if (!track) {
            revealPlaceholder('Сначала выберите трек, затем откройте окно видео.');
            return;
        }

        videoWindow = window.open(
            './player.html',
            'zvuk-video-window',
            'width=480,height=360,left=80,top=80,resizable=yes,scrollbars=no'
        );

        const videoId = track.getAttribute('data-video');
        const title = `${track.querySelector('.track-details h4').textContent} — ${track.querySelector('.track-details p').textContent}`;
        const source = track.getAttribute('data-video-source');

        // Окно могло открыться позже, поэтому передаём клип повторно
        // через BroadcastChannel и дублируем в localStorage
        setTimeout(() => {
            notifyVideoWindow(videoId
                ? { type: 'load-clip', videoId, track: title, source }
                : { type: 'no-clip', track: title });
        }, 900);
    });


    // Первоначальный подсчет времени для треков в списке
    trackItems.forEach(item => {
        const audioSrc = item.getAttribute('data-src');
        const timeSpan = item.querySelector('.track-time');

        if (audioSrc) {
            const tempAudio = new Audio(audioSrc);
            tempAudio.addEventListener('loadedmetadata', () => {
                timeSpan.textContent = formatTime(tempAudio.duration);
            });
        }
    });

    // Функция синхронизации иконки плей/пауза везде
    function updatePlayStatus(isPlaying) {
        if (isPlaying) {
            playerPlayBtn.textContent = '❚❚';
        } else {
            playerPlayBtn.textContent = '▶';
        }

        // Подсветка активного трека
        trackItems.forEach(i => i.classList.remove('playing'));
        if (isPlaying && currentTrack) {
            currentTrack.classList.add('playing');
        }
    }

    // Клик по треку из списка: всегда переключает (или запускает) трек
    trackItems.forEach(item => {
        item.addEventListener('click', () => {
            const audioSrc = item.getAttribute('data-src');
            const videoSrc = item.getAttribute('data-video');
            const trackName = item.querySelector('.track-details h4').textContent;
            const trackArtist = item.querySelector('.track-details p').textContent;
            const stub = item.querySelector('.track-cover-stub');
            const currentAudioPath = audio.getAttribute('src');
            // Сравниваем именно элементы списка: у разных треков могут
            // быть одинаковые аудиофайлы, поэтому путь к файлу не подходит
            const sameTrack = item === currentTrack;

            bottomPlayer.classList.add('active');
            playerTitle.textContent = trackName;
            playerArtist.textContent = trackArtist;

            // Повторный клик по играющему треку — пауза/продолжение
            if (sameTrack && !audio.paused) {
                audio.pause();
                pauseVideo();
                stub.textContent = '▶';
                updatePlayStatus(false);
                saveNow(false);
                return;
            }
            if (sameTrack && audio.paused) {
                audio.play().then(() => {
                    stub.textContent = '❚❚';
                    updatePlayStatus(true);
                    playVideo();
                    saveNow(true);
                });
                return;
            }

            // Любой другой трек: сразу переключаемся — без предварительной остановки
            playTrack(item);
        });
    });

    // Единая точка запуска трека
    function playTrack(item, startAt) {
        const audioSrc = item.getAttribute('data-src');
        const videoSrc = item.getAttribute('data-video');
        const trackName = item.querySelector('.track-details h4').textContent;
        const trackArtist = item.querySelector('.track-details p').textContent;
        const stub = item.querySelector('.track-cover-stub');

        trackItems.forEach(i => {
            i.classList.remove('playing');
            i.querySelector('.track-cover-stub').textContent = '▶';
        });

        currentTrack = item;
        bottomPlayer.classList.add('active');
        playerTitle.textContent = trackName;
        playerArtist.textContent = trackArtist;

        // 1) Сначала грузим клип (он тяжелее), затем одновременно стартуем оба
        const trackLabel = `${trackName} — ${trackArtist}`;
        const videoSource = item.getAttribute('data-video-source');
        loadClip(videoSrc, trackLabel, videoSource).then(() => {
            startAudioAndVideo(audioSrc, startAt || 0, stub);
        });

        notifyVideoWindow(videoSrc
            ? { type: 'load-clip', videoId: videoSrc, track: trackLabel, source: videoSource }
            : { type: 'no-clip', track: trackLabel });
    }

    // Синхронный старт: аудио и клип запускаются вместе
    function startAudioAndVideo(audioSrc, startAt, stub) {
        // Всегда грузим заново: у разных треков может быть один и тот же файл,
        // но начинать воспроизведение нужно с начала
        audio.setAttribute('src', audioSrc);
        audio.load();

        const beginAudio = () => {
            if (startAt > 0 && audio.duration && startAt < audio.duration) {
                audio.currentTime = startAt;
            }
            audio.volume = playerVolume.value / 100;

            // Запускаем видео и аудио в один момент
            playVideo();
            audio.play()
                .then(() => {
                    if (stub) stub.textContent = '❚❚';
                    updatePlayStatus(true);
                    saveNow(true);
                })
                .catch(err => console.error('Ошибка запуска:', err));
        };

        if (audio.readyState >= 1) {
            beginAudio();
        } else {
            audio.addEventListener('loadedmetadata', beginAudio, { once: true });
        }
    }

    // Кнопка Плей/Пауза в САМОЙ нижней панели
    playerPlayBtn.addEventListener('click', () => {
        const currentAudioSrc = audio.getAttribute('src');
        if (!currentAudioSrc) return; // Если ничего не выбрано

        // Ищем активный трек в списке, чтобы синхронизировать иконку ▶/❚❚
        const activeTrack = Array.from(trackItems).find(i => i.getAttribute('data-src') === currentAudioSrc);
        const stub = activeTrack ? activeTrack.querySelector('.track-cover-stub') : null;

        if (!audio.paused) {
            audio.pause();
            pauseVideo();
            notifyVideoWindow({ type: 'pause-clip' });
            updatePlayStatus(false);
            if (stub) stub.textContent = '▶';
            saveState(currentAudioSrc, audio.currentTime, false);
        } else {
            audio.play().then(() => {
                updatePlayStatus(true);
                if (stub) stub.textContent = '❚❚';
                playVideo();
                notifyVideoWindow({ type: 'play-clip' });
                saveState(currentAudioSrc, audio.currentTime, true);
            });
        }
    });

    // Обновление ползунка перемотки во время воспроизведения
    audio.addEventListener('timeupdate', () => {
        if (!isNaN(audio.duration)) {
            // Рассчитываем процент прогресса
            const progressPercent = (audio.currentTime / audio.duration) * 100;
            playerProgress.value = progressPercent;

            // Обновляем текущее время текстом
            playerCurrentTime.textContent = formatTime(audio.currentTime);
            playerTotalTime.textContent = formatTime(audio.duration);
        }
    });

    // Раз в секунду сохраняем позицию, чтобы продолжить трек на другой вкладке сайта
    setInterval(() => {
        const audioSrc = audio.getAttribute('src');
        if (!audioSrc) return;
        saveState(audioSrc, audio.currentTime, !audio.paused);
    }, 1000);

    // Перемотка пользователем (когда двигает ползунок)
    playerProgress.addEventListener('input', () => {
        if (!isNaN(audio.duration)) {
            const newTime = (playerProgress.value / 100) * audio.duration;
            audio.currentTime = newTime;
            const audioSrc = audio.getAttribute('src');
            if (audioSrc) saveState(audioSrc, newTime, !audio.paused);
        }
    });

    // Управление громкостью (только аудио: клип всегда без звука)
    playerVolume.addEventListener('input', () => {
        audio.volume = playerVolume.value / 100;
    });

    // Конец трека
    audio.addEventListener('ended', () => {
        trackItems.forEach(i => i.querySelector('.track-cover-stub').textContent = '▶');
        updatePlayStatus(false);
        pauseVideo();
        notifyVideoWindow({ type: 'pause-clip' });
        playerProgress.value = 0;
        playerCurrentTime.textContent = '0:00';
        saveState(audio.getAttribute('src'), 0, false);
    });

    // ==================== СОХРАНЕНИЕ ПРОГРЕССА ====================
    // Позволяет продолжить трек с того же места на любой вкладке сайта.
    function saveNow(isPlaying) {
        const audioSrc = audio.getAttribute('src');
        if (audioSrc) saveState(audioSrc, audio.currentTime, isPlaying);
    }

    function saveState(audioSrc, time, isPlaying) {
        if (!audioSrc) return;
        const item = Array.from(trackItems).find(i => i.getAttribute('data-src') === audioSrc);
        const state = {
            src: audioSrc,
            time: time || 0,
            playing: !!isPlaying,
            video: item ? item.getAttribute('data-video') : null,
            videoSource: item ? item.getAttribute('data-video-source') : null,
            title: item ? item.querySelector('.track-details h4').textContent : '',
            artist: item ? item.querySelector('.track-details p').textContent : ''
        };

        if (window.ZvukPlayer) {
            window.ZvukPlayer.save(state, true);
        } else {
            try {
                state.savedAt = Date.now();
                localStorage.setItem(STATE_KEY, JSON.stringify(state));
            } catch (err) {
                // localStorage может быть недоступен
            }
        }
    }

    // Восстанавливаем трек, если пользователь вернулся на главную
    function restoreState() {
        let state = null;
        try {
            state = JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
        } catch (err) {
            state = null;
        }
        if (!state || !state.src) return;

        const item = Array.from(trackItems).find(i => i.getAttribute('data-src') === state.src);
        if (!item) return;

        currentTrack = item;
        bottomPlayer.classList.add('active');
        playerTitle.textContent = item.querySelector('.track-details h4').textContent;
        playerArtist.textContent = item.querySelector('.track-details p').textContent;

        // Позиция с учётом времени, прошедшего с момента сохранения
        const elapsed = state.playing ? (Date.now() - (state.savedAt || Date.now())) / 1000 : 0;
        const startAt = (state.time || 0) + elapsed;

        audio.setAttribute('src', state.src);
        audio.volume = playerVolume.value / 100;

        audio.addEventListener('loadedmetadata', () => {
            if (startAt && audio.duration && startAt < audio.duration) {
                audio.currentTime = startAt;
                playerCurrentTime.textContent = formatTime(startAt);
            }
        }, { once: true });

        audio.load();

        const trackLabel = `${playerTitle.textContent} — ${playerArtist.textContent}`;
        loadClip(item.getAttribute('data-video'), trackLabel, item.getAttribute('data-video-source'));

        if (state.playing) {
            // Продолжаем воспроизведение там, где остановились
            audio.play()
                .then(() => {
                    item.querySelector('.track-cover-stub').textContent = '❚❚';
                    updatePlayStatus(true);
                    playVideo();
                })
                .catch(() => {
                    updatePlayStatus(false);
                });
        }
    }

    // ---------- Синхронизация между страницами сайта ----------
    if (window.ZvukPlayer && window.ZvukPlayer.channel) {
        window.ZvukPlayer.channel.onmessage = (event) => {
            const data = event.data || {};
            if (data.type === 'state' && data.state) {
                // Другая вкладка сайта сообщила о смене трека
                const item = Array.from(trackItems).find(i => i.getAttribute('data-src') === data.state.src);
                if (item) {
                    currentTrack = item;
                    bottomPlayer.classList.add('active');
                    playerTitle.textContent = item.querySelector('.track-details h4').textContent;
                    playerArtist.textContent = item.querySelector('.track-details p').textContent;
                    item.classList.add('playing');
                }
            }
        };
    }

    restoreState();
});
