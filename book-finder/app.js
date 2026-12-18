(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var titleEl = $('title'), authorEl = $('author'), clearBtn = $('clearTitle'), titleErr = $('titleErr');
  var state = { format: 'any', mode: 'finder' };

  /* ---------- Theme ---------- */
  var toggle = $('themeToggle');
  function syncThemeLabel() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    toggle.querySelector('.tt-icon').innerHTML = dark ? '&#9728;' : '&#9790;';
    toggle.querySelector('.tt-label').textContent = dark ? 'Light' : 'Night';
    toggle.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  toggle.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('jst-bf-theme', next); } catch (e) {}
    syncThemeLabel();
  });
  syncThemeLabel();

  /* ---------- Prompts ---------- */
  var FORMAT_TEXT = {
    any: '',
    pdf: ' I prefer a PDF or page scan.',
    epub: ' I prefer an EPUB or Kindle-compatible file.',
    audio: ' I prefer a free audiobook (MP3).'
  };
  function bookPhrase(title, author) {
    return '"' + title + '"' + (author ? ' by ' + author : '');
  }
  function buildPrompt(title, author, mode, format) {
    var b = bookPhrase(title || '[BOOK TITLE]', author);
    var f = FORMAT_TEXT[format] || '';
    if (mode === 'amazon') {
      return 'Before I buy ' + b + ', check whether a legal free copy already exists.\n' +
        'Tell me:\n' +
        '1. When the work was first published\n' +
        '2. Whether the original text is in the public domain in the U.S. as of 2026\n' +
        '3. Whether paid editions are likely reprints of a public-domain text, or contain newer copyrighted material such as a modern translation, introduction, or notes\n' +
        '4. Where I can legally download a free copy, and in which formats\n' +
        'Keep it brief and flag anything you are unsure about.' + f;
    }
    if (mode === 'copyright') {
      return 'Is ' + b + ' in the public domain in the U.S. as of 2026?\n' +
        'Please tell me:\n' +
        '1. The original publication year (and the translation year, if translated)\n' +
        '2. Whether it is public domain in the U.S., and why\n' +
        '3. Whether any modern translations, introductions, notes, or illustrations might still be copyrighted\n' +
        '4. A trusted source where I can confirm this\n' +
        'If you are unsure about any point, say so rather than guessing.';
    }
    if (mode === 'audio') {
      return 'Is there a free, legal public-domain audiobook of ' + b + '?\n' +
        'Please answer in a short table with:\n' +
        '1. Original publication year\n' +
        '2. Whether it is public domain in the U.S. as of 2026\n' +
        '3. Where to find a free audiobook (e.g., LibriVox, Internet Archive), with direct links if possible\n' +
        '4. The narrator, language, and whether the recording is complete or abridged\n' +
        'If you are unsure about any point, say so rather than guessing.';
    }
    return 'Is ' + b + ' available as a free, legal public-domain download?\n' +
      'Please answer in a short table with:\n' +
      '1. Original publication year (and translation year, if translated)\n' +
      '2. Whether it is public domain in the U.S. as of 2026, and why\n' +
      '3. The best trusted archives to find it (e.g., Project Gutenberg, Standard Ebooks, Internet Archive, Wikisource)\n' +
      '4. Available formats (EPUB, PDF, Kindle, plain text, audio)\n' +
      'If you are unsure about any point, say so rather than guessing.' + f;
  }
  function buildGoogleQuery(title, author, mode, format) {
    var b = bookPhrase(title, author);
    var q;
    if (mode === 'amazon') q = 'Before I buy ' + b + ', is there a free legal public-domain copy online? When was it published, and where can I download it free from Project Gutenberg, Internet Archive, or Standard Ebooks?';
    else if (mode === 'copyright') q = 'Is ' + b + ' in the public domain in the U.S.? What year was it first published, and where can I find the original public-domain edition?';
    else if (mode === 'audio') q = 'Where can I find a free public-domain audiobook of ' + b + ' on LibriVox or the Internet Archive?';
    else q = 'Where can I download ' + b + ' for free as a legal public-domain book? Is it public domain, and is it on Project Gutenberg, Internet Archive, Standard Ebooks, or Wikisource?';
    if (format === 'pdf' && mode !== 'audio') q += ' I want a PDF.';
    if (format === 'epub' && mode !== 'audio') q += ' I want an EPUB or Kindle file.';
    if (format === 'audio' && mode !== 'audio') q += ' I also want a free audiobook.';
    return q;
  }

  /* ---------- Links ---------- */
  function val(el) { return (el.value || '').replace(/\s+/g, ' ').trim(); }
  function terms() {
    var t = val(titleEl), a = val(authorEl);
    return { title: t, author: a, plain: (t + (a ? ' ' + a : '')).trim() };
  }
  var enc = encodeURIComponent;

  function update() {
    var t = terms();
    var prompt = buildPrompt(t.title, t.author, state.mode, state.format);
    $('promptPreview').textContent = prompt;
    clearBtn.hidden = !titleEl.value;

    var gq = t.title ? buildGoogleQuery(t.title, t.author, state.mode, state.format) : '';
    var aiPrompt = t.title ? prompt : '';
    $('btnGoogle').href = 'https://www.google.com/search?q=' + enc(gq);
    $('btnChatGPT').href = 'https://chatgpt.com/?q=' + enc(aiPrompt);
    $('btnPerplexity').href = 'https://www.perplexity.ai/search?q=' + enc(aiPrompt);
    $('btnGrok').href = 'https://grok.com/?q=' + enc(aiPrompt);

    var p = t.plain;
    // LibriVox advanced search matches title and author fields separately.
    var lv = 'https://librivox.org/search?search_form=advanced';
    if (t.title) lv += '&title=' + enc(t.title);
    if (t.author) lv += '&author=' + enc(t.author);
    lv += '&q=' + enc(p);
    $('btnIA').href = 'https://archive.org/search?query=' + enc(p);
    $('btnGutenberg').href = 'https://www.gutenberg.org/ebooks/search/?query=' + enc(p);
    $('btnStandard').href = 'https://standardebooks.org/ebooks?query=' + enc(p);
    $('btnLibrivox').href = lv;
    $('btnWikisource').href = 'https://en.wikisource.org/w/index.php?search=' + enc(p);
    $('btnOpenLibrary').href = 'https://openlibrary.org/search?q=' + enc(p);
  }

  function requireTitle(e) {
    if (!val(titleEl)) {
      if (e) e.preventDefault();
      titleErr.hidden = false;
      titleEl.classList.add('invalid');
      titleEl.focus();
      titleEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  }
  ['btnGoogle', 'btnChatGPT', 'btnPerplexity', 'btnGrok', 'btnIA', 'btnGutenberg', 'btnStandard', 'btnLibrivox', 'btnWikisource', 'btnOpenLibrary'].forEach(function (id) {
    $(id).addEventListener('click', requireTitle);
  });

  titleEl.addEventListener('input', function () {
    if (val(titleEl)) { titleErr.hidden = true; titleEl.classList.remove('invalid'); }
    update();
  });
  authorEl.addEventListener('input', update);
  clearBtn.addEventListener('click', function () { titleEl.value = ''; update(); titleEl.focus(); });

  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (chip) {
    chip.addEventListener('click', function () {
      titleEl.value = chip.getAttribute('data-title') || '';
      authorEl.value = chip.getAttribute('data-author') || '';
      titleErr.hidden = true; titleEl.classList.remove('invalid');
      update();
    });
  });

  function pillGroup(containerId, attr, key) {
    var box = $(containerId);
    box.addEventListener('click', function (e) {
      var btn = e.target.closest('.pill');
      if (!btn) return;
      Array.prototype.forEach.call(box.querySelectorAll('.pill'), function (p) {
        var on = p === btn;
        p.classList.toggle('active', on);
        p.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      var prev = state[key];
      state[key] = btn.getAttribute(attr);
      if (key === 'mode' && state.mode === 'audio') setFormat('audio');
      if (key === 'mode' && prev === 'audio' && state.mode !== 'audio' && state.format === 'audio') setFormat('any');
      if (key === 'format' && state.format === 'audio') setMode('audio');
      if (key === 'format' && state.format !== 'audio' && state.mode === 'audio') setMode('finder');
      update();
    });
  }
  function setPill(containerId, attr, value) {
    Array.prototype.forEach.call($(containerId).querySelectorAll('.pill'), function (p) {
      var on = p.getAttribute(attr) === value;
      p.classList.toggle('active', on);
      p.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function setFormat(v) { state.format = v; setPill('formatPills', 'data-format', v); }
  function setMode(v) { state.mode = v; setPill('modePills', 'data-mode', v); }
  pillGroup('formatPills', 'data-format', 'format');
  pillGroup('modePills', 'data-mode', 'mode');

  $('finderForm').addEventListener('submit', function (e) { e.preventDefault(); if (requireTitle()) window.open($('btnGoogle').href, '_blank', 'noopener'); });

  /* ---------- Copy ---------- */
  var copyBtn = $('copyBtn'), copyTimer = null;
  function feedback(ok) {
    copyBtn.textContent = ok ? 'Copied!' : 'Select & copy the prompt above';
    copyBtn.classList.toggle('copied', ok);
    $('copyStatus').textContent = ok ? 'Prompt copied to clipboard' : 'Copy failed';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(function () { copyBtn.textContent = 'Copy Prompt'; copyBtn.classList.remove('copied'); }, 1800);
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  copyBtn.addEventListener('click', function () {
    if (!requireTitle()) return;
    var text = $('promptPreview').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { feedback(true); }, function () { feedback(fallbackCopy(text)); });
    } else {
      feedback(fallbackCopy(text));
    }
  });

  update();
})();
