// ==================== ПОДСВЕТКА АКТИВНОЙ ВКЛАДКИ МЕНЮ ====================
// Работает на всех страницах: сравнивает адрес ссылки с текущей страницей
// и подсвечивает зелёным только ту вкладку, где пользователь находится сейчас.

(function () {
    function markActive() {
        const links = document.querySelectorAll('nav a');
        if (!links.length) return;

        // Текущее имя файла: "index.html", "library.html" и т.д.
        // На главной адрес может заканчиваться на "/" — приводим к index.html
        let current = window.location.pathname.split('/').pop().toLowerCase();
        if (!current) current = 'index.html';

        links.forEach(link => {
            const href = (link.getAttribute('href') || '').trim();

            // Ссылки-заглушки ("#") активными не делаем
            if (!href || href === '#') {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
                return;
            }

            const target = href.split('/').pop().split('?')[0].split('#')[0].toLowerCase();

            if (target === current) {
                link.classList.add('active');
                link.setAttribute('aria-current', 'page');
            } else {
                link.classList.remove('active');
                link.removeAttribute('aria-current');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', markActive);
    } else {
        markActive();
    }
})();