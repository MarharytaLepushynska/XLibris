document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('aiRecognitionButton');
    const fileInput = document.getElementById('coverImage');
    const titleInput = document.getElementById('title');
    const authorInput = document.getElementById('authorName');
    const status = document.getElementById('aiRecognitionMessage');

    if (!button || !fileInput || !titleInput || !authorInput || !status) {
        return;
    }

    const setStatus = (message, type = '') => {
        status.textContent = message;
        status.className = 'ai-recognition-message';
        if (type) {
            status.classList.add(`is-${type}`);
        }
    };

    button.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', async () => {
        const file = fileInput.files?.[0];

        if (!file) {
            return;
        }

        if (!['image/jpeg', 'image/png'].includes(file.type)) {
            setStatus('Оберіть зображення у форматі JPG або PNG.', 'error');
            fileInput.value = '';
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        const csrfInput = document.querySelector('input[name="_csrf"]');
        const headers = {};

        if (csrfInput) {
            headers['X-CSRF-TOKEN'] = csrfInput.value;
        }

        button.disabled = true;
        setStatus('Розпізнаємо обкладинку...');

        try {
            const response = await fetch('/books/recognize', {
                method: 'POST',
                body: formData,
                headers
            });

            if (!response.ok) {
                let message = 'Не вдалося розпізнати книгу.';

                try {
                    const errorBody = await response.json();
                    message = errorBody.detail
                        || errorBody.message
                        || errorBody.error
                        || message;
                } catch (_) {
                    // Використовуємо стандартне повідомлення.
                }

                throw new Error(message);
            }

            const suggestion = await response.json();
            let filled = false;

            if (suggestion.title?.trim()) {
                titleInput.value = suggestion.title.trim();
                filled = true;
            }

            if (suggestion.authorName?.trim()) {
                authorInput.value = suggestion.authorName.trim();
                filled = true;
            }

            if (filled) {
                setStatus(
                    'Готово! Перевірте розпізнані дані.',
                    'success'
                );
            } else {
                setStatus(
                    'Не вдалося розпізнати дані або поля вже заповнені.',
                    'error'
                );
            }

        } catch (error) {
            setStatus(
                error.message || 'Помилка під час розпізнавання обкладинки.',
                'error'
            );
        } finally {
            button.disabled = false;
            fileInput.value = '';
        }
    });
});