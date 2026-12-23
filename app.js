document.addEventListener('DOMContentLoaded', () => {
    const learnMoreBtn = document.getElementById('learnMoreBtn');
    const learnMoreModal = document.getElementById('learnMoreModal');
    const closeLearnMoreBtn = document.getElementById('closeLearnMoreBtn');
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const appSwitcher = document.querySelector('.app-switcher');

    // ===== Learn More Modal =====
    learnMoreBtn?.addEventListener('click', () => {
        learnMoreModal.classList.add('open');
    });

    closeLearnMoreBtn?.addEventListener('click', () => {
        learnMoreModal.classList.remove('open');
    });

    learnMoreModal?.addEventListener('click', (e) => {
        if (e.target === learnMoreModal) {
            learnMoreModal.classList.remove('open');
        }
    });

    // ===== Night / Light Mode =====
    function applyTheme(isDark) {
        document.body.classList.toggle('dark-mode', isDark);
        if (themeToggleBtn) {
            const icon = themeToggleBtn.querySelector('.tt-icon');
            const lbl = themeToggleBtn.querySelector('.tt-label');
            if (icon && lbl) {
                icon.innerHTML = isDark ? '&#9728;' : '&#9790;';
                lbl.textContent = isDark ? 'Light' : 'Night';
                themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
            } else {
                themeToggleBtn.textContent = isDark ? 'Light Mode' : 'Night Mode';
            }
        }
        localStorage.setItem('mainMenuDarkMode', isDark ? 'true' : 'false');
    }

    const savedDark = localStorage.getItem('mainMenuDarkMode') === 'true';
    applyTheme(savedDark);

    themeToggleBtn?.addEventListener('click', () => {
        const isCurrentlyDark = document.body.classList.contains('dark-mode');
        applyTheme(!isCurrentlyDark);
    });

    // Close app switcher when clicking outside
    document.addEventListener('click', (e) => {
        if (appSwitcher?.open && !appSwitcher.contains(e.target)) {
            appSwitcher.open = false;
        }
    });
});
