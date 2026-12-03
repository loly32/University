// ==================== ФОРМА ОБРАТНОЙ СВЯЗИ ====================
// Валидация полей и вывод сообщения об отправке.

(function () {
    function initForm() {
        const form = document.getElementById('contact-form');
        if (!form) return;

        const status = document.getElementById('form-status');
        const nameInput = document.getElementById('contact-name');
        const emailInput = document.getElementById('contact-email');
        const messageInput = document.getElementById('contact-message');

        function showStatus(text, type) {
            if (!status) return;
            status.textContent = text;
            status.className = 'form-status visible form-status--' + type;
        }

        function hideStatus() {
            if (!status) return;
            status.className = 'form-status';
            status.textContent = '';
        }

        form.addEventListener('submit', (event) => {
            event.preventDefault();

            const name = (nameInput.value || '').trim();
            const email = (emailInput.value || '').trim();
            const message = (messageInput.value || '').trim();

            if (!name) {
                showStatus('Укажите ваше имя.', 'error');
                nameInput.focus();
                return;
            }

            // Простая проверка e-mail: что-то@что-то.домен
            const emailOk = /^[^\s@]+@[^\s@]+\.[a-zA-Zа-яА-Я]{2,}$/.test(email);
            if (!emailOk) {
                showStatus('Укажите корректный email, например example@mail.ru.', 'error');
                emailInput.focus();
                return;
            }

            if (message.length < 10) {
                showStatus('Сообщение должно содержать не менее 10 символов.', 'error');
                messageInput.focus();
                return;
            }

            showStatus('Спасибо! Сообщение отправлено. Ответим на ' + email + '.', 'ok');
            form.reset();
        });

        // Сброс ошибки при вводе
        [nameInput, emailInput, messageInput].forEach(input => {
            if (!input) return;
            input.addEventListener('input', hideStatus);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initForm);
    } else {
        initForm();
    }
})();