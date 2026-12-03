// ==================== КНОПКИ САЙДБАРА БИБЛИОТЕКИ ====================
// Сортировка карточек, фильтры «офлайн» и «скрыть прослушанные»,
// создание нового плейлиста. Все изменения видны сразу.

(function () {
    const state = {
        sortDesc: true,      // true — сначала новые
        offlineOnly: false,
        hidePlayed: false
    };

    function getCards() {
        return Array.from(document.querySelectorAll('#tab-all .playlist-card'))
            .filter(card => !card.classList.contains('playlist-card--create'));
    }

    function applyFilters() {
        getCards().forEach(card => {
            const offline = card.getAttribute('data-offline') === 'true';
            const played = card.getAttribute('data-played') === 'true';

            let visible = true;
            if (state.offlineOnly && !offline) visible = false;
            if (state.hidePlayed && played) visible = false;

            card.classList.toggle('playlist-card--hidden', !visible);
        });
    }

    function applySort() {
        const grid = document.querySelector('#tab-all .library-grid');
        if (!grid) return;

        const cards = getCards();
        const createCard = grid.querySelector('.playlist-card--create');

        cards.sort((a, b) => {
            const ya = parseInt(a.getAttribute('data-year') || '0', 10);
            const yb = parseInt(b.getAttribute('data-year') || '0', 10);
            return state.sortDesc ? yb - ya : ya - yb;
        });

        cards.forEach(card => grid.appendChild(card));
        if (createCard) grid.appendChild(createCard);

        updateStats();
    }

    function updateStats() {
        const total = document.querySelectorAll('.playlist-card').length;
        const playlists = getCards().length;
        const tracksEl = document.getElementById('stat-playlists');

        if (tracksEl) tracksEl.textContent = String(playlists);
        // лёгкая подсветка, чтобы было видно, что статистика обновилась
        const statsList = document.querySelector('.feature-list');
        if (statsList) {
            statsList.style.transition = 'color 0.3s ease';
            statsList.style.color = '#1db954';
            setTimeout(() => { statsList.style.color = ''; }, 400);
        }
        void total;
    }

    function toggleButton(button, onText, offText, stateKey) {
        state[stateKey] = !state[stateKey];
        button.setAttribute('aria-pressed', state[stateKey] ? 'true' : 'false');
        button.textContent = state[stateKey] ? onText : offText;
        applyFilters();
    }

    function initLibrary() {
        const btnSort = document.getElementById('btn-sort');
        const btnOffline = document.getElementById('btn-offline');
        const btnHidePlayed = document.getElementById('btn-hide-played');
        const btnNew = document.getElementById('btn-new-playlist');

        if (btnSort) {
            btnSort.addEventListener('click', () => {
                state.sortDesc = !state.sortDesc;
                btnSort.setAttribute('aria-pressed', state.sortDesc ? 'true' : 'false');
                btnSort.textContent = state.sortDesc ? 'Сортировка: сначала новые' : 'Сортировка: сначала старые';
                applySort();
            });
        }

        if (btnOffline) {
            btnOffline.addEventListener('click', () => {
                toggleButton(btnOffline, 'Только офлайн: вкл', 'Только офлайн: выкл', 'offlineOnly');
            });
        }

        if (btnHidePlayed) {
            btnHidePlayed.addEventListener('click', () => {
                toggleButton(btnHidePlayed, 'Скрывать прослушанные: вкл', 'Скрывать прослушанные: выкл', 'hidePlayed');
            });
        }

        if (btnNew) {
            btnNew.addEventListener('click', () => {
                const grid = document.querySelector('#tab-all .library-grid');
                if (!grid) return;

                const year = new Date().getFullYear();
                const card = document.createElement('article');
                card.className = 'playlist-card';
                card.setAttribute('data-year', String(year));
                card.setAttribute('data-offline', 'false');
                card.setAttribute('data-played', 'false');
                card.innerHTML =
                    '<div class="playlist-card__cover playlist-card__cover--dark">&#9835;</div>' +
                    '<h3 class="playlist-card__title">Новый плейлист</h3>' +
                    '<p class="playlist-card__meta">0 треков &middot; ' + year + '</p>' +
                    '<button type="button" class="btn-outline-app btn-app--sm">Добавить треки</button>';

                const createCard = grid.querySelector('.playlist-card--create');
                if (createCard) {
                    grid.insertBefore(card, createCard);
                } else {
                    grid.appendChild(card);
                }

                applySort();
                applyFilters();
                updateStats();
            });
        }

        applySort();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initLibrary);
    } else {
        initLibrary();
    }
})();