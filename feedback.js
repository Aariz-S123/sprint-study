// Use GitHub's new-issue form. Never read keys, study history or question text.
(() => {
    const dialog = document.getElementById('feedback');
    const field = id => document.getElementById('feedback-' + id);
    const form = field('form');
    const title = field('title');
    const body = field('body');
    const status = field('status');
    const defaultStatus = status.textContent;

    function setPrompt() {
        const bug = field('type').value === 'Bug report';
        field('prompt').textContent = bug ? 'What happened?' : 'What would you change?';
        field('hint').textContent = bug
            ? 'Include the steps, what you expected and what happened instead. Up to 700 characters.'
            : 'Describe your idea and how it would help you study. Up to 700 characters.';
    }

    function prepare() {
        for (const input of [title, body]) {
            input.setCustomValidity(input.value.trim() ? '' : 'Please enter more than spaces.');
        }
        if (!form.reportValidity()) return false;
        form.elements.namedItem('title').value = '[' + field('type').value + '] ' + title.value.trim();
        form.elements.namedItem('body').value = 'Area: ' + field('area').value + '\n\n' + body.value.trim();
        return true;
    }

    field('open').onclick = () => {
        if (!title.value && !body.value) {
            field('area').value = document.querySelector('.nav-tab.active').textContent.trim();
        }
        dialog.showModal();
    };
    field('close').onclick = () => dialog.close();
    // Keep SAT keyboard shortcuts inactive while editing a draft.
    dialog.addEventListener('keydown', event => event.stopPropagation());
    field('type').onchange = setPrompt;
    form.oninput = () => {
        title.setCustomValidity('');
        body.setCustomValidity('');
        status.textContent = defaultStatus;
    };
    form.onreset = () => {
        form.oninput();
        queueMicrotask(setPrompt);
    };
    form.onsubmit = event => {
        if (!prepare()) {
            event.preventDefault();
            return;
        }
        status.textContent = 'Finish posting in the GitHub tab. If it didn’t open, copy your draft instead.';
    };
    field('copy').onclick = async () => {
        if (!prepare()) return;
        const draft = form.elements.namedItem('title').value + '\n\n' + form.elements.namedItem('body').value;
        try {
            await navigator.clipboard.writeText(draft);
            status.textContent = 'Draft copied. Nothing has been posted.';
        } catch {
            status.textContent = 'Clipboard unavailable. Select and copy the summary and details manually.';
        }
    };
    setPrompt();
})();
