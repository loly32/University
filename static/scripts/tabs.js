// ==================== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ====================
// Работает без Bootstrap: кнопки с data-tab-target открывают свой .tab-pane.

(function () {
    function initTabs() {
        const tabLists = document.querySelectorAll('.app-tabs');

        tabLists.forEach(list => {
            const buttons = list.querySelectorAll('.app-tabs__link');
            const content = list.nextElementSibling;
            if (!content || !content.classList.contains('tab-content')) return;

            const panes = content.querySelectorAll('.tab-pane');

            buttons.forEach(button => {
                button.addEventListener('click', () => {
                    const target = button.getAttribute('data-tab-target');
                    if (!target) return;

                    buttons.forEach(b => {
                        b.classList.remove('active');
                        b.setAttribute('aria-selected', 'false');
                    });

                    panes.forEach(p => p.classList.remove('active'));

                    button.classList.add('active');
                    button.setAttribute('aria-selected', 'true');

                    const pane = content.querySelector(target);
                    if (pane) pane.classList.add('active');
                });
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTabs);
    } else {
        initTabs();
    }
})();