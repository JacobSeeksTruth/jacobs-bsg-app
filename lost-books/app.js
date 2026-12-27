
/* ===== Bookmark this page (hamburger menu) ===== */
function setupBookmarkButton() {
    const btn = document.getElementById('bookmarkBtn');
    if (!btn) return;
    const modal = document.getElementById('bookmarkModal');
    const urlInput = document.getElementById('bookmarkUrl');
    const copyBtn = document.getElementById('bookmarkCopyBtn');
    const closeBtn = document.getElementById('closeBookmarkBtn');
    const isApple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/.test(navigator.userAgent);

    function showHelp() {
        if (!modal) return;
        if (urlInput) urlInput.value = location.href;
        if (copyBtn) copyBtn.textContent = 'Copy link';
        // Highlight the tip that matches this device
        modal.querySelectorAll('[data-tip]').forEach(li => {
            const tip = li.getAttribute('data-tip');
            li.classList.toggle('tip-match', (tip === 'apple' && isApple) || (tip === 'android' && isAndroid) || (tip === 'desktop' && !isApple && !isAndroid));
        });
        modal.classList.add('open');
    }
    function closeHelp() { modal?.classList.remove('open'); }

    btn.addEventListener('click', async () => {
        const data = { title: document.title, url: location.href };
        if (navigator.share) {
            try {
                await navigator.share(data);
                return; // share sheet includes Add Bookmark / Add to Home Screen
            } catch (err) {
                if (err && err.name === 'AbortError') return; // user closed the share sheet
                // share failed or not allowed: fall through to the help popup
            }
        }
        showHelp();
    });

    copyBtn?.addEventListener('click', async () => {
        const url = location.href;
        let ok = false;
        try {
            if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url); ok = true; }
        } catch (e) { ok = false; }
        if (!ok && urlInput) {
            urlInput.focus();
            urlInput.select();
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        }
        copyBtn.textContent = ok ? '✓ Copied' : 'Select and copy the link';
    });
    closeBtn?.addEventListener('click', closeHelp);
    modal?.addEventListener('click', (e) => { if (e.target === modal) closeHelp(); });
}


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
    const comingSoonModal = document.getElementById('comingSoonModal');
    const closeComingSoonBtn = document.getElementById('closeComingSoonBtn');
    const comingSoonBtns = document.querySelectorAll('.coming-soon-btn');

    function formatTime(seconds) {
        if (isNaN(seconds) || !isFinite(seconds)) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    setupHamburgerMenu();
    setupBookmarkButton();

    // Learn More
    learnMoreBtn?.addEventListener('click', () => learnMoreModal.classList.add('open'));
    closeLearnMoreBtn?.addEventListener('click', () => learnMoreModal.classList.remove('open'));
    learnMoreModal?.addEventListener('click', e => {
        if (e.target === learnMoreModal) learnMoreModal.classList.remove('open');
    });

    // Theme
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
    applyTheme(localStorage.getItem('mainMenuDarkMode') === 'true');
    themeToggleBtn?.addEventListener('click', () => {
        applyTheme(!document.body.classList.contains('dark-mode'));
    });

    // Coming Soon
    comingSoonBtns.forEach(btn => {
        btn.addEventListener('click', () => comingSoonModal.classList.add('open'));
    });
    closeComingSoonBtn?.addEventListener('click', () => comingSoonModal.classList.remove('open'));
    comingSoonModal?.addEventListener('click', e => {
        if (e.target === comingSoonModal) comingSoonModal.classList.remove('open');
    });

    // Accordion (kept for future use)
    document.querySelectorAll('.accordion-header').forEach(header => {
        header.addEventListener('click', () => {
            const targetId = header.getAttribute('data-target');
            const content = document.getElementById(targetId);
            if (!content) return;

            const isOpen = content.classList.contains('open');
            const parent = header.closest('.accordion-item')?.parentElement;

            if (parent) {
                parent.querySelectorAll(':scope > .accordion-item > .accordion-content').forEach(c => c.classList.remove('open'));
                parent.querySelectorAll(':scope > .accordion-item > .accordion-header').forEach(h => h.classList.remove('active'));
            }

            if (!isOpen) {
                content.classList.add('open');
                header.classList.add('active');
            }
        });
    });

    // Audio Players (kept for future use)
    document.querySelectorAll('.chapter-block').forEach(block => {
        const audio = block.querySelector('audio');
        const playBtn = block.querySelector('.play-pause-btn');
        const progressBar = block.querySelector('.progress-bar');
        const currentTimeEl = block.querySelector('.current-time');
        const totalTimeEl = block.querySelector('.total-time');
        const rewindBtn = block.querySelector('.rewind-btn');
        const restartBtn = block.querySelector('.restart-btn');
        const forwardBtn = block.querySelector('.forward-btn');

        if (!audio || !playBtn) return;

        audio.addEventListener('loadedmetadata', () => {
            totalTimeEl.textContent = formatTime(audio.duration);
            progressBar.max = audio.duration;
        });

        if (audio.readyState >= 1) {
            totalTimeEl.textContent = formatTime(audio.duration);
            progressBar.max = audio.duration;
        }

        audio.addEventListener('timeupdate', () => {
            progressBar.value = audio.currentTime;
            currentTimeEl.textContent = formatTime(audio.currentTime);
        });

        audio.addEventListener('ended', () => {
            playBtn.textContent = 'Play';
            progressBar.value = 0;
            currentTimeEl.textContent = '0:00';
        });

        playBtn.addEventListener('click', () => {
            document.querySelectorAll('audio').forEach(other => {
                if (other !== audio && !other.paused) {
                    other.pause();
                    const otherBtn = other.closest('.chapter-block')?.querySelector('.play-pause-btn');
                    if (otherBtn) otherBtn.textContent = 'Play';
                }
            });

            if (audio.paused) {
                audio.play().then(() => playBtn.textContent = 'Pause')
                    .catch(() => alert('Unable to play this audio. Please try again.'));
            } else {
                audio.pause();
                playBtn.textContent = 'Play';
            }
        });

        progressBar?.addEventListener('input', () => {
            audio.currentTime = progressBar.value;
            currentTimeEl.textContent = formatTime(audio.currentTime);
        });

        rewindBtn?.addEventListener('click', () => {
            audio.currentTime = Math.max(0, audio.currentTime - 15);
        });

        restartBtn?.addEventListener('click', () => {
            audio.currentTime = 0;
            currentTimeEl.textContent = '0:00';
            progressBar.value = 0;
        });

        forwardBtn?.addEventListener('click', () => {
            audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 15);
        });
    });
});
