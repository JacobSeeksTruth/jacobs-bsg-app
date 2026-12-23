
/* ===== Hamburger menu ===== */
function setupHamburgerMenu() {
    const btn = document.getElementById('menuBtn');
    const panel = document.getElementById('menuPanel');
    if (!btn || !panel) return;
    const closeBtn = document.getElementById('menuCloseBtn');
    function setOpen(open) {
        panel.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        setOpen(panel.hidden);
    });
    closeBtn?.addEventListener('click', () => { setOpen(false); btn.focus(); });
    document.addEventListener('click', (e) => {
        if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); }
    });
    // Close the menu after choosing an item (links still navigate normally)
    panel.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', () => setOpen(false));
    });
    window.__closeMenu = () => setOpen(false);
}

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

    setupHamburgerMenu();

    // Close app switcher when clicking outside
    document.addEventListener('click', (e) => {
        if (appSwitcher?.open && !appSwitcher.contains(e.target)) {
            appSwitcher.open = false;
        }
    });
});
