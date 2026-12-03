// ==================== ЧАСТЫЕ ВОПРОСЫ (аккордеон) ====================
// Клик по вопросу раскрывает ответ и закрывает остальные.

(function () {
    function initFaq() {
        const items = document.querySelectorAll('.faq-item');
        if (!items.length) return;

        items.forEach(item => {
            const question = item.querySelector('.faq-item__question');
            const mark = item.querySelector('.faq-item__mark');
            if (!question) return;

            question.addEventListener('click', () => {
                const isOpen = item.classList.contains('open');

                items.forEach(other => {
                    other.classList.remove('open');
                    const q = other.querySelector('.faq-item__question');
                    const m = other.querySelector('.faq-item__mark');
                    if (q) q.setAttribute('aria-expanded', 'false');
                    if (m) m.textContent = '+';
                });

                if (!isOpen) {
                    item.classList.add('open');
                    question.setAttribute('aria-expanded', 'true');
                    if (mark) mark.textContent = '–';
                }
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFaq);
    } else {
        initFaq();
    }
})();