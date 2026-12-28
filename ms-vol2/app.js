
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

const curriculumVerses = [
    { id: 1, ref: "Matthew 6:9", label: "Matthew 6:9", translations: {
        KJV: "Our Father which art in heaven, Hallowed be thy name.",
        BSB: "Our Father in heaven, hallowed be Your name.",
        WEB: "Our Father in heaven, may your name be kept holy."
    }},
    { id: 2, ref: "Matthew 6:10", label: "Matthew 6:10", translations: {
        KJV: "Thy kingdom come. Thy will be done in earth, as it is in heaven.",
        BSB: "Your kingdom come, Your will be done, on earth as it is in heaven.",
        WEB: "Let your Kingdom come. Let your will be done on earth as it is in heaven."
    }},
    { id: 3, ref: "Matthew 6:11", label: "Matthew 6:11", translations: {
        KJV: "Give us this day our daily bread.",
        BSB: "Give us this day our daily bread.",
        WEB: "Give us today our daily bread."
    }},
    { id: 4, ref: "Matthew 6:12", label: "Matthew 6:12", translations: {
        KJV: "And forgive us our debts, as we forgive our debtors.",
        BSB: "And forgive us our debts, as we also have forgiven our debtors.",
        WEB: "Forgive us our debts, as we also forgive our debtors."
    }},
    { id: 5, ref: "Matthew 6:13a", label: "Matthew 6:13a · Standard Ending", translations: {
        KJV: "And lead us not into temptation, but deliver us from evil:",
        BSB: "And lead us not into temptation, but deliver us from the evil one.",
        WEB: "Bring us not into temptation, but deliver us from the evil one."
    }},
    { id: 6, ref: "Matthew 6:13b", label: "Matthew 6:13b · Missing Ending / Doxology Variation", translations: {
        KJV: "For thine is the kingdom, and the power, and the glory, for ever. Amen.",
        BSB: "For Yours is the kingdom and the power and the glory, forever. Amen.",
        WEB: "For yours is the Kingdom, the power, and the glory forever. Amen."
    }},
    { id: 7, ref: "Matthew 6:9-13a", label: "Matthew 6:9–13a · Full Prayer (Standard Ending)", translations: {
        KJV: "Our Father which art in heaven, Hallowed be thy name. Thy kingdom come. Thy will be done in earth, as it is in heaven. Give us this day our daily bread. And forgive us our debts, as we forgive our debtors. And lead us not into temptation, but deliver us from evil.",
        BSB: "Our Father in heaven, hallowed be Your name. Your kingdom come, Your will be done, on earth as it is in heaven. Give us this day our daily bread. And forgive us our debts, as we also have forgiven our debtors. And lead us not into temptation, but deliver us from the evil one.",
        WEB: "Our Father in heaven, may your name be kept holy. Let your Kingdom come. Let your will be done on earth as it is in heaven. Give us today our daily bread. Forgive us our debts, as we also forgive our debtors. Bring us not into temptation, but deliver us from the evil one."
    }},
    { id: 8, ref: "Matthew 6:9-13b", label: "Matthew 6:9–13 · Full Prayer with Doxology Variation", translations: {
        KJV: "Our Father which art in heaven, Hallowed be thy name. Thy kingdom come. Thy will be done in earth, as it is in heaven. Give us this day our daily bread. And forgive us our debts, as we forgive our debtors. And lead us not into temptation, but deliver us from evil: For thine is the kingdom, and the power, and the glory, for ever. Amen.",
        BSB: "Our Father in heaven, hallowed be Your name. Your kingdom come, Your will be done, on earth as it is in heaven. Give us this day our daily bread. And forgive us our debts, as we also have forgiven our debtors. And lead us not into temptation, but deliver us from the evil one. For Yours is the kingdom and the power and the glory, forever. Amen.",
        WEB: "Our Father in heaven, may your name be kept holy. Let your Kingdom come. Let your will be done on earth as it is in heaven. Give us today our daily bread. Forgive us our debts, as we also forgive our debtors. Bring us not into temptation, but deliver us from the evil one. For yours is the Kingdom, the power, and the glory forever. Amen."
    }}
];

const hintPhrases = {
    "Matthew 6:9": "Our Father in heaven",
    "Matthew 6:10": "Your kingdom come",
    "Matthew 6:11": "Daily bread",
    "Matthew 6:12": "Forgive us our debts",
    "Matthew 6:13a": "Deliver us from evil",
    "Matthew 6:13b": "Thine is the kingdom",
    "Matthew 6:9-13a": "Our Father in heaven",
    "Matthew 6:9-13b": "For ever. Amen."
};

let originalWordsArray = [];
let currentVerseText = "";
let currentReference = "";
let currentActiveId = null;
let masteredVerses = JSON.parse(localStorage.getItem('msVol2MasteredScriptures')) || [];
let forceUnlocked = localStorage.getItem('msVol2ForceUnlockedDevotional') === 'true';
let insertTarget = null;
let insertPosition = null;
let longPressTimer = null;
let rewardLongPressTimer = null;
let rewardHoldTriggered = false;
let isMusicMuted = false;
let allExpanded = false;

let lastTranslation = 'KJV';

function getSelectedTranslation() {
    const v = document.getElementById('versionSelect')?.value;
    return (v && v !== 'JSTR') ? v : (lastTranslation || 'KJV');
}

function updateEnglishLines() {
    const t = getSelectedTranslation();
    document.querySelectorAll('.verse-dropdown').forEach(dropdown => {
        const ref = dropdown.getAttribute('data-ref');
        const verseObj = curriculumVerses.find(v => v.ref === ref);
        const englishEl = dropdown.querySelector('.english-line');
        if (verseObj && englishEl && verseObj.translations[t]) {
            englishEl.innerHTML = `<br><strong>English (${t}):</strong> ${verseObj.translations[t]}`;
        }
    });
}

function setExpandAllState(expanded) {
    allExpanded = expanded;
    const topBtn = document.getElementById('expandAllTop');
    const bottomBtn = document.getElementById('expandAllBottom');
    if (topBtn) topBtn.textContent = expanded ? 'Collapse ▾' : 'Expand ▾';
    if (bottomBtn) bottomBtn.textContent = expanded ? 'Collapse ▾' : 'Expand ▾';

    ['hebrewContent', 'greekContent', 'aramaicContent', 'latinContent'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', !expanded);
    });
    document.querySelectorAll('details.wfw').forEach(d => { d.open = expanded; });

    document.querySelectorAll('.verse-body').forEach(body => {
        body.classList.toggle('hidden', !expanded);
    });
}

function renderCurriculum() {
    const grid = document.getElementById('curriculumGrid');
    if (!grid) return;
    grid.innerHTML = "";
    
    curriculumVerses.forEach(v => {
        const isMastered = masteredVerses.includes(v.id);
        const item = document.createElement('div');
        item.className = `verse-item ${isMastered ? 'mastered' : ''}`;
        item.innerHTML = `
            <span><strong>${v.id}.</strong> ${v.label || v.ref} (${getSelectedTranslation()})</span>
            <span class="status-badge">${isMastered ? '✓ Mastered' : 'Not Done'}</span>
        `;
        item.onclick = () => startCurriculumVerse(v);
        grid.appendChild(item);
    });

    const rewardContainer = document.getElementById('rewardContainer');
    if (!rewardContainer) return;
    
    const allCompleted = curriculumVerses.every(v => masteredVerses.includes(v.id));
    const isUnlocked = allCompleted || forceUnlocked;
    
    rewardContainer.innerHTML = "";
    const rewardBtn = document.createElement('div');
    
    if (isUnlocked) {
        rewardBtn.className = "reward-item unlocked";
        rewardBtn.innerHTML = `<span class="devotional-blue">Devotional: Praying to Our Father as Jesus Taught Us</span> (Unlocked)`;
        rewardBtn.onclick = () => toggleRewardModal(true);
    } else {
        rewardBtn.className = "reward-item locked";
        rewardBtn.innerText = "Devotional: Praying to Our Father as Jesus Taught Us (Locked)";
        rewardBtn.setAttribute('role', 'button');
        rewardBtn.setAttribute('tabindex', '0');
        rewardBtn.setAttribute('aria-disabled', 'true');
        // Tap / click while locked: show the unlock popup (the 3-second secret hold still works)
        rewardBtn.addEventListener('click', () => {
            if (rewardHoldTriggered) {
                rewardHoldTriggered = false;
                return;
            }
            toggleLockedModal(true);
        });
        rewardBtn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleLockedModal(true);
            }
        });
        rewardBtn.addEventListener('touchstart', startRewardLongPress, {passive: true});
        rewardBtn.addEventListener('mousedown', startRewardLongPress);
        rewardBtn.addEventListener('touchend', cancelRewardLongPress);
        rewardBtn.addEventListener('mouseup', cancelRewardLongPress);
        rewardBtn.addEventListener('mouseleave', cancelRewardLongPress);
    }
    rewardContainer.appendChild(rewardBtn);

    updateEnglishLines();
}

function startRewardLongPress() {
    cancelRewardLongPress();
    rewardHoldTriggered = false;
    rewardLongPressTimer = setTimeout(() => {
        rewardHoldTriggered = true;
        forceUnlocked = true;
        localStorage.setItem('msVol2ForceUnlockedDevotional', 'true');
        renderCurriculum();
        if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
        alert("Devotional unlocked!");
    }, 3000);
}

function cancelRewardLongPress() {
    if (rewardLongPressTimer) {
        clearTimeout(rewardLongPressTimer);
        rewardLongPressTimer = null;
    }
}

function startCurriculumVerse(verseObj) {
    currentActiveId = verseObj.id;
    const t = getSelectedTranslation();
    document.getElementById('verseInput').value = verseObj.translations[t];
    document.getElementById('referenceInput').value = `${verseObj.ref} (${t})`;
    initGame();
}

function clearInsertMode() {
    if (insertTarget) insertTarget.classList.remove('insert-target');
    insertTarget = null;
    insertPosition = null;
    document.getElementById('insertControls')?.classList.add('hidden');
    // clear outlines
    document.getElementById('insertBeforeBtn').style.outline = 'none';
    document.getElementById('insertAfterBtn').style.outline = 'none';
}

function updatePuzzleStatus() {
    const statusEl = document.getElementById('puzzleStatus');
    const customBottom = document.getElementById('customBottomBack');
    if (!statusEl) return;

    if (currentActiveId === null) {
        statusEl.classList.add('hidden');
        if (customBottom) customBottom.classList.remove('hidden');
        return;
    }

    statusEl.classList.remove('hidden');
    if (customBottom) customBottom.classList.add('hidden');
    const isMastered = masteredVerses.includes(currentActiveId);
    statusEl.textContent = isMastered ? "Status: Mastered" : "Status: Not Done";
    statusEl.classList.toggle('mastered', isMastered);
}

function initGame() {
    clearInsertMode();
    
    currentVerseText = document.getElementById('verseInput').value.trim();
    currentReference = document.getElementById('referenceInput').value.trim();
    
    if (!currentVerseText) {
        alert("Please select or enter a verse first!");
        return;
    }
    if (!currentReference) currentReference = "Custom Verse";

    originalWordsArray = currentVerseText.split(/\s+/).filter(w => w.length > 0);

    document.getElementById('verseDisplayHeader').innerText = currentReference;

    const cleanRef = currentActiveId !== null ? (curriculumVerses.find(v => v.id === currentActiveId)?.ref || '') : currentReference.replace(/\s*\((KJV|BSB|WEB|JSTR)\)\s*$/, '').trim();
    document.getElementById('hintRef').innerText = currentReference;
    document.getElementById('hintPhrase').innerText = hintPhrases[cleanRef] || "Remember the key phrase...";
    document.getElementById('hintText').innerText = currentVerseText;
    document.getElementById('hintText').classList.add('hidden');

    const seeBtn = document.getElementById('seeFullVerseBtn');
    seeBtn.textContent = "See Full Verse";
    seeBtn.classList.remove('hide-mode');

    const wordPool = document.getElementById('wordPool');
    const dropZone = document.getElementById('dropZone');
    wordPool.innerHTML = "";
    dropZone.innerHTML = "";
    
    document.getElementById('successBlock').classList.add('hidden');

    const isCustom = currentActiveId === null;

    document.getElementById('gameControls').classList.toggle('hidden', isCustom);
    document.getElementById('curriculumSuccessNav').classList.toggle('hidden', isCustom);
    document.getElementById('customSuccessNav').classList.toggle('hidden', !isCustom);

    let indexedWords = originalWordsArray.map((word, index) => ({ word, index }));
    for (let i = indexedWords.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indexedWords[i], indexedWords[j]] = [indexedWords[j], indexedWords[i]];
    }

    indexedWords.forEach(item => {
        wordPool.appendChild(createWordPiece(item.word));
    });

    updatePuzzleStatus();

    document.getElementById('setupView').classList.add('hidden');
    document.getElementById('gameView').classList.remove('hidden');
    document.getElementById('optionsModal')?.classList.remove('open');
}

function createWordPiece(word) {
    const el = document.createElement('div');
    el.className = 'word-piece';
    el.innerText = word;

    el.addEventListener('click', (e) => {
        if (insertTarget && insertPosition && el.parentElement.id === 'wordPool') {
            e.stopPropagation();
            performInsert(el);
            return;
        }
        if (el.parentElement.id === 'wordPool') {
            document.getElementById('dropZone').appendChild(el);
        } else if (el !== insertTarget) {
            document.getElementById('wordPool').appendChild(el);
        }
        checkWinState();
    });

    el.addEventListener('touchstart', startLongPress, {passive: true});
    el.addEventListener('mousedown', startLongPress);
    el.addEventListener('touchend', cancelLongPress);
    el.addEventListener('mouseup', cancelLongPress);
    el.addEventListener('mouseleave', cancelLongPress);
    el.addEventListener('touchmove', cancelLongPress);

    function startLongPress() {
        if (el.parentElement.id !== 'dropZone') return;
        cancelLongPress();
        longPressTimer = setTimeout(() => {
            clearInsertMode();
            insertTarget = el;
            el.classList.add('insert-target');
            document.getElementById('insertControls').classList.remove('hidden');
            if (navigator.vibrate) navigator.vibrate(40);
        }, 600);
    }

    function cancelLongPress() {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
    }

    return el;
}

function performInsert(poolPiece) {
    if (!insertTarget || !insertPosition) return;
    const dropZone = document.getElementById('dropZone');
    if (insertPosition === 'before') {
        dropZone.insertBefore(poolPiece, insertTarget);
    } else {
        if (insertTarget.nextSibling) {
            dropZone.insertBefore(poolPiece, insertTarget.nextSibling);
        } else {
            dropZone.appendChild(poolPiece);
        }
    }
    clearInsertMode();
    checkWinState();
}

function moveSelectedWord(direction) {
    if (!insertTarget) return;
    const dropZone = document.getElementById('dropZone');
    const children = Array.from(dropZone.children);
    const index = children.indexOf(insertTarget);
    if (index === -1) return;

    if (direction === 'left' && index > 0) {
        dropZone.insertBefore(insertTarget, children[index - 1]);
    } else if (direction === 'right' && index < children.length - 1) {
        dropZone.insertBefore(children[index + 1], insertTarget);
    }
    // keep the panel open and the highlight
    checkWinState();
}

function checkWinState() {
    const dropZone = document.getElementById('dropZone');
    const placedWords = Array.from(dropZone.children).map(el => el.innerText);

    if (placedWords.length !== originalWordsArray.length) return;

    const isCorrect = placedWords.every((word, index) => word === originalWordsArray[index]);

    if (isCorrect) {
        if (currentActiveId !== null && !masteredVerses.includes(currentActiveId)) {
            masteredVerses.push(currentActiveId);
            localStorage.setItem('msVol2MasteredScriptures', JSON.stringify(masteredVerses));
        }
        document.getElementById('successBlock').classList.remove('hidden');
        document.getElementById('gameControls').classList.add('hidden');
        updatePuzzleStatus();
        clearInsertMode();
    }
}

function goToMainMenu() {
    clearInsertMode();
    document.getElementById('gameView').classList.add('hidden');
    document.getElementById('setupView').classList.remove('hidden');
    document.getElementById('successBlock').classList.add('hidden');
    currentActiveId = null;
    renderCurriculum();
}

function goToOptionsFromCustom() {
    clearInsertMode();
    document.getElementById('gameView').classList.add('hidden');
    document.getElementById('setupView').classList.remove('hidden');
    document.getElementById('successBlock').classList.add('hidden');
    currentActiveId = null;
    toggleOptions(true);
    document.getElementById('customVerseContent').classList.remove('hidden');
}

function goToNextTrack() {
    if (currentActiveId === null) {
        goToMainMenu();
        return;
    }
    const currentIndex = curriculumVerses.findIndex(v => v.id === currentActiveId);
    const nextIndex = currentIndex + 1;
    if (nextIndex < curriculumVerses.length) {
        startCurriculumVerse(curriculumVerses[nextIndex]);
    } else {
        goToMainMenu();
        if (curriculumVerses.every(v => masteredVerses.includes(v.id)) || forceUnlocked) {
            setTimeout(() => toggleRewardModal(true), 400);
        }
    }
}

function retryPuzzle() {
    initGame();
}

function toggleHint(show) {
    document.getElementById('hintModal').classList.toggle('open', show);
}

function toggleRewardModal(show) {
    document.getElementById('rewardModal').classList.toggle('open', show);
    const sel = document.getElementById('devotionalVerseSelect');
    const disp = document.getElementById('devotionalVerseDisplay');
    if (!show && sel && disp) {
        sel.value = "";
        disp.classList.add('hidden');
    }
}

function toggleLockedModal(show) {
    const m = document.getElementById('lockedModal');
    if (!m) return;
    m.classList.toggle('open', show);
    if (show) document.getElementById('closeLockedBtn')?.focus();
}

function toggleJstrModal(show) {
    const m = document.getElementById('jstrModal');
    if (!m) return;
    m.classList.toggle('open', show);
    if (show) document.getElementById('closeJstrBtn')?.focus();
}

function togglePrayerNotes(show) {
    document.getElementById('prayerNotesModal')?.classList.toggle('open', show);
}

function toggleOptions(show) {
    document.getElementById('optionsModal').classList.toggle('open', show);
}

function applyDarkMode(enabled) {
    document.body.classList.toggle('dark-mode', enabled);
    localStorage.setItem('mainMenuDarkMode', enabled ? 'true' : 'false');
    localStorage.setItem('darkMode', enabled ? 'true' : 'false');

    const label = document.getElementById('modeLabel');
    if (label) {
        label.textContent = enabled ? 'Light Mode' : 'Night Mode';
    }
    const toggle = document.getElementById('darkModeToggle');
    if (toggle) {
        toggle.checked = enabled;
    }
    const heroBtn = document.getElementById('themeToggleBtn');
    if (heroBtn) {
        const icon = heroBtn.querySelector('.tt-icon');
        const lbl = heroBtn.querySelector('.tt-label');
        if (icon && lbl) {
            icon.innerHTML = enabled ? '&#9728;' : '&#9790;';
            lbl.textContent = enabled ? 'Light' : 'Night';
            heroBtn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        } else {
            heroBtn.textContent = enabled ? 'Light Mode' : 'Night Mode';
        }
    }
}

function resetAllProgress() {
    if (!confirm("Are you sure you want to reset all Mastered verses and lock the Devotional again?")) return;

    masteredVerses = [];
    forceUnlocked = false;
    localStorage.setItem('msVol2MasteredScriptures', JSON.stringify([]));
    localStorage.setItem('msVol2ForceUnlockedDevotional', 'false');
    renderCurriculum();
    alert("All progress has been reset.");
}

function setupMusic() {
    const audio = document.getElementById('bgMusic');
    const source = document.getElementById('audioSource');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const restartBtn = document.getElementById('restartMusicBtn');
    const muteBtn = document.getElementById('muteMusicBtn');
    const selectSongBtn = document.getElementById('selectSongBtn');
    const songSelectModal = document.getElementById('songSelectModal');
    const closeSongSelectBtn = document.getElementById('closeSongSelectBtn');
    const currentSongTitle = document.getElementById('currentSongTitle');
    if (!audio || !playPauseBtn) return;

    let playRequestId = 0;

    function setPlayButton(playing) {
        playPauseBtn.textContent = playing ? 'Pause' : 'Play';
        playPauseBtn.classList.toggle('btn-pause', playing);
        playPauseBtn.classList.toggle('btn-play', !playing);
    }

    // Start playback from inside the tap/click gesture. Only a genuine failure shows a message;
    // AbortError just means this play request was superseded (e.g., by Pause), so it is ignored.
    function startPlayback(retried) {
        const requestId = ++playRequestId;
        let p;
        try {
            p = audio.play();
        } catch (e) {
            p = Promise.reject(e);
        }
        if (!p || typeof p.then !== 'function') {
            setPlayButton(!audio.paused);
            return;
        }
        p.then(() => {
            if (requestId === playRequestId) setPlayButton(true);
        }).catch((err) => {
            if (requestId !== playRequestId) return; // superseded by a newer request
            if (err && err.name === 'AbortError') return;
            if (!retried) {
                // Not ready yet: try once more as soon as the audio can play
                const retry = () => {
                    audio.removeEventListener('canplay', retry);
                    if (requestId === playRequestId && audio.paused) startPlayback(true);
                };
                audio.addEventListener('canplay', retry);
                setTimeout(() => {
                    audio.removeEventListener('canplay', retry);
                    if (requestId === playRequestId && audio.paused) startPlayback(true);
                }, 1500);
                return;
            }
            setPlayButton(false);
            alert('Unable to play audio. Please try again or select a different song.');
        });
    }

    // Keep the button in sync with the real audio state
    audio.addEventListener('playing', () => setPlayButton(true));
    audio.addEventListener('pause', () => setPlayButton(false));
    audio.addEventListener('ended', () => setPlayButton(false));

    playPauseBtn.addEventListener('click', () => {
        if (audio.paused) {
            startPlayback(false);
        } else {
            playRequestId++;
            audio.pause();
            setPlayButton(false);
        }
    });

    restartBtn.addEventListener('click', () => {
        try { audio.currentTime = 0; } catch (e) {}
        startPlayback(false);
    });

    muteBtn.addEventListener('click', () => {
        isMusicMuted = !isMusicMuted;
        audio.muted = isMusicMuted;
        muteBtn.textContent = isMusicMuted ? 'Unmute' : 'Mute';
    });

    selectSongBtn.addEventListener('click', () => {
        songSelectModal.classList.add('open');
    });

    closeSongSelectBtn.addEventListener('click', () => {
        songSelectModal.classList.remove('open');
    });

    songSelectModal.addEventListener('click', (e) => {
        if (e.target === songSelectModal) songSelectModal.classList.remove('open');
    });

    document.querySelectorAll('.song-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const newSrc = btn.getAttribute('data-src');
            const newTitle = btn.getAttribute('data-title');
            const wasPlaying = !audio.paused;

            playRequestId++;
            audio.pause();
            source.src = newSrc;
            if (btn.getAttribute('data-type')) source.type = btn.getAttribute('data-type');
            audio.load();
            currentSongTitle.textContent = newTitle;
            setPlayButton(false);

            songSelectModal.classList.remove('open');
            if (wasPlaying) startPlayback(false);
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const sharedPref = localStorage.getItem('mainMenuDarkMode');
    const savedDark = (sharedPref !== null ? sharedPref : localStorage.getItem('darkMode')) === 'true';
    applyDarkMode(savedDark);

    document.getElementById('themeToggleBtn')?.addEventListener('click', () => {
        applyDarkMode(!document.body.classList.contains('dark-mode'));
    });

    setupHamburgerMenu();
    setupBookmarkButton();

    renderCurriculum();
    setupMusic();
    updateEnglishLines();

    const versionSelect = document.getElementById('versionSelect');
    versionSelect?.addEventListener('change', () => {
        if (versionSelect.value === 'JSTR') {
            // Keep the previously active translation and show the JSTR blurb
            versionSelect.value = lastTranslation;
            toggleJstrModal(true);
            return;
        }
        lastTranslation = versionSelect.value;
        renderCurriculum();
        updateEnglishLines();
    });

    document.getElementById('closeJstrBtn')?.addEventListener('click', () => toggleJstrModal(false));
    document.getElementById('jstrModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'jstrModal') toggleJstrModal(false);
    });

    // The Lord's Prayer Notes (hamburger menu)
    document.getElementById('prayerNotesBtn')?.addEventListener('click', () => togglePrayerNotes(true));
    document.getElementById('closePrayerNotesBtn')?.addEventListener('click', () => togglePrayerNotes(false));
    document.getElementById('prayerNotesModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'prayerNotesModal') togglePrayerNotes(false);
    });

    document.getElementById('optionsBtn')?.addEventListener('click', () => toggleOptions(true));
    document.getElementById('closeOptionsBtn')?.addEventListener('click', () => toggleOptions(false));
    document.getElementById('optionsModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'optionsModal') toggleOptions(false);
    });

    // Section toggles
    document.getElementById('customVerseToggleBtn')?.addEventListener('click', () => {
        document.getElementById('customVerseContent').classList.toggle('hidden');
    });
    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
        document.getElementById('langContent').classList.toggle('hidden');
    });
    document.getElementById('musicSectionToggleBtn')?.addEventListener('click', () => {
        document.getElementById('musicSectionContent').classList.toggle('hidden');
    });
    document.getElementById('resetToggleBtn')?.addEventListener('click', () => {
        document.getElementById('resetContent').classList.toggle('hidden');
    });

    // Hebrew / Greek
    document.getElementById('hebrewToggleBtn')?.addEventListener('click', () => {
        document.getElementById('hebrewContent').classList.toggle('hidden');
    });
    document.getElementById('greekToggleBtn')?.addEventListener('click', () => {
        document.getElementById('greekContent').classList.toggle('hidden');
    });
    document.getElementById('aramaicToggleBtn')?.addEventListener('click', () => {
        document.getElementById('aramaicContent').classList.toggle('hidden');
    });
    document.getElementById('latinToggleBtn')?.addEventListener('click', () => {
        document.getElementById('latinContent').classList.toggle('hidden');
    });

    // Individual verses
    document.querySelectorAll('[data-verse-toggle]').forEach(title => {
        title.addEventListener('click', () => {
            const body = title.nextElementSibling;
            if (body) body.classList.toggle('hidden');
        });
    });

    // Expand / Collapse
    document.getElementById('expandAllTop')?.addEventListener('click', () => {
        setExpandAllState(!allExpanded);
    });
    document.getElementById('expandAllBottom')?.addEventListener('click', () => {
        setExpandAllState(!allExpanded);
    });

    // Reset
    document.getElementById('resetProgressBtn')?.addEventListener('click', resetAllProgress);
    document.getElementById('devotionalHintToggle')?.addEventListener('click', () => {
        document.getElementById('devotionalHintContent').classList.toggle('hidden');
    });

    document.getElementById('darkModeToggle')?.addEventListener('change', (e) => {
        applyDarkMode(e.target.checked);
    });

    document.getElementById('generateBtn')?.addEventListener('click', () => {
        currentActiveId = null;
        initGame();
    });

    // Custom Back button
    document.getElementById('customBackBtn')?.addEventListener('click', goToOptionsFromCustom);

    // Custom Retry
    document.getElementById('customRetryBtn')?.addEventListener('click', retryPuzzle);

    // Insert / Move controls
    document.getElementById('insertBeforeBtn')?.addEventListener('click', () => {
        insertPosition = 'before';
        document.getElementById('insertBeforeBtn').style.outline = '2px solid #0369a1';
        document.getElementById('insertAfterBtn').style.outline = 'none';
    });
    document.getElementById('insertAfterBtn')?.addEventListener('click', () => {
        insertPosition = 'after';
        document.getElementById('insertAfterBtn').style.outline = '2px solid #0369a1';
        document.getElementById('insertBeforeBtn').style.outline = 'none';
    });
    document.getElementById('cancelInsertBtn')?.addEventListener('click', clearInsertMode);

    document.getElementById('moveLeftBtn')?.addEventListener('click', () => moveSelectedWord('left'));
    document.getElementById('moveRightBtn')?.addEventListener('click', () => moveSelectedWord('right'));

    document.getElementById('showHintBtn')?.addEventListener('click', () => toggleHint(true));
    document.getElementById('closeHintBtn')?.addEventListener('click', () => toggleHint(false));
    document.getElementById('newVerseBtn')?.addEventListener('click', goToMainMenu);

    document.getElementById('seeFullVerseBtn')?.addEventListener('click', () => {
        const full = document.getElementById('hintText');
        const btn = document.getElementById('seeFullVerseBtn');
        
        if (full.classList.contains('hidden')) {
            full.classList.remove('hidden');
            btn.textContent = "Hide Full Verse";
            btn.classList.add('hide-mode');
        } else {
            full.classList.add('hidden');
            btn.textContent = "See Full Verse";
            btn.classList.remove('hide-mode');
        }
    });

    document.getElementById('nextTrackBtn')?.addEventListener('click', goToNextTrack);
    document.getElementById('retryBtn')?.addEventListener('click', retryPuzzle);
    document.getElementById('backToDirBtn')?.addEventListener('click', goToMainMenu);

    document.getElementById('closeRewardBtn')?.addEventListener('click', () => toggleRewardModal(false));

    document.getElementById('closeLockedBtn')?.addEventListener('click', () => toggleLockedModal(false));
    document.getElementById('lockedModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'lockedModal') toggleLockedModal(false);
    });

    document.getElementById('devotionalVerseSelect')?.addEventListener('change', (e) => {
        const ref = e.target.value;
        const display = document.getElementById('devotionalVerseDisplay');
        if (ref) {
            const verseObj = curriculumVerses.find(v => v.ref === ref);
            const t = getSelectedTranslation();
            if (verseObj && verseObj.translations[t]) {
                display.innerHTML = `<strong>${ref} (${t})</strong><br>${verseObj.translations[t]}`;
                display.classList.remove('hidden');
            }
        } else {
            display.classList.add('hidden');
        }
    });

    document.getElementById('hintModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'hintModal') toggleHint(false);
    });
    document.getElementById('rewardModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'rewardModal') toggleRewardModal(false);
    });
});
