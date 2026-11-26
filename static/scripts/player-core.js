// ==================== ОБЩИЙ ДВИЖОК ПЛЕЕРА ====================
// Работает на КАЖДОЙ странице сайта. Состояние (трек, позиция, клип)
// хранится в localStorage и синхронизируется через BroadcastChannel,
// поэтому музыка и клип продолжаются при переходе между страницами.

(function () {
    const STATE_KEY = 'zvuk-player-state';
    const CHANNEL = 'zvuk-player-sync';

    let channel = null;
    try {
        channel = 'BroadcastChannel' in window ? new BroadcastChannel(CHANNEL) : null;
    } catch (e) {
        channel = null;
    }

    // ---------- Чтение/запись состояния ----------
    function readState() {
        try {
            return JSON.parse(localStorage.getItem(STATE_KEY) || 'null');
        } catch (e) {
            return null;
        }
    }

    function writeState(state, broadcast) {
        try {
            state.savedAt = Date.now();
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
        } catch (e) {
            // localStorage недоступен
        }
        if (broadcast && channel) {
            channel.postMessage({ type: 'state', state: state });
        }
    }

    // Текущая позиция воспроизведения с учётом прошедшего времени
    function currentPosition(state) {
        if (!state) return 0;
        if (!state.playing) return state.time || 0;
        const elapsed = (Date.now() - (state.savedAt || Date.now())) / 1000;
        return (state.time || 0) + elapsed;
    }

    // ---------- Публичный API ----------
    window.ZvukPlayer = {
        getState: readState,
        getPosition: () => currentPosition(readState()),
        isPlaying: () => {
            const s = readState();
            return !!(s && s.playing);
        },
        save: writeState,
        channel: channel,
        STATE_KEY: STATE_KEY,
        // Команды другим вкладкам (например, «играй трек X»)
        send: (payload) => {
            if (channel) channel.postMessage(payload);
            try {
                localStorage.setItem('zvuk-player-command', JSON.stringify({
                    ...payload,
                    ts: Date.now()
                }));
            } catch (e) {
                // ignore
            }
        }
    };
})();
