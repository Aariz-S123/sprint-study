// Load Google Forms only when requested. Keep the frame mounted so closing
// the dialog does not discard an unfinished response.
(() => {
    const dialog = document.getElementById('feedback');
    const frame = document.getElementById('feedback-frame');
    const link = document.getElementById('feedback-link');

    document.getElementById('feedback-open').onclick = () => {
        if (!frame.hasAttribute('src')) {
            const url = new URL(link.href);
            url.searchParams.set('embedded', 'true');
            frame.src = url.href;
        }
        dialog.showModal();
    };
    document.getElementById('feedback-close').onclick = () => dialog.close();
    dialog.addEventListener('keydown', event => event.stopPropagation());
})();
