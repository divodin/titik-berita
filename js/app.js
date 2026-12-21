/* ============================================================
   TITIK MERAH — Logika Aplikasi Prototype
   Bergantung pada js/data.js (CATEGORIES, AUTHORS, ARTICLES).
   ============================================================ */
(function () {
  'use strict';

  /* ---------- 1. Utilitas ---------- */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch]);

  /* Escape lebih dulu, baru terjemahkan penanda **tebal** dan *miring*. */
  const inline = (text = '') =>
    escapeHTML(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');

  const icon = (name, className = '') =>
    `<svg class="icon${className ? ' ' + className : ''}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;

  const prefersReducedMotion = () =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dateLongFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const dateShortFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const formatDate = (iso, short = false) => (short ? dateShortFmt : dateLongFmt).format(new Date(`${iso}T00:00:00`));

  /* ---------- 2. Konstanta & state ---------- */
  const SITE_TITLE = 'Titik Merah — Jurnal Gagasan & Cerita';
  const PAGE_SIZE = 6;
  const STORAGE_KEY = 'titik-merah:saved';
  const SEARCH_LIMIT = 6;
  const SEARCH_TERMS = ['Melambat', 'Teknologi', 'Karier', 'Buku', 'Perjalanan', 'Menulis'];
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const byDateDesc = (a, b) => new Date(b.date) - new Date(a.date);
  const FEATURED = ARTICLES.find((a) => a.featured) || ARTICLES[0];
  const GRID_ARTICLES = ARTICLES.filter((a) => a.slug !== FEATURED.slug).sort(byDateDesc);
  const EDITOR_PICKS = GRID_ARTICLES.filter((a) => a.editorPick).slice(0, 3);

  const getArticle = (slug) => ARTICLES.find((a) => a.slug === slug) || null;
  const articleHref = (article) => `#/artikel/${article.slug}`;

  function loadSaved() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const ids = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(ids)) return new Set();
      return new Set(ids.filter((id) => ARTICLES.some((a) => a.slug === id)));
    } catch (err) {
      return new Set();
    }
  }

  function persistSaved() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(state.saved)));
    } catch (err) {
      /* Penyimpanan lokal tidak tersedia (mis. mode privat) — bookmark tetap berfungsi selama sesi. */
    }
  }

  const state = {
    view: 'home',
    category: 'Semua',
    visibleCount: PAGE_SIZE,
    saved: loadSaved(),
    pendingScroll: null,
    pendingCategory: null,
    pendingNav: null,
    search: { query: '', results: [], activeIndex: -1 }
  };

  const searchDialog = $('#searchDialog');
  const menuDialog = $('#menuDialog');
  const searchInput = $('#searchInput');
  const newsletterForm = $('#newsletterForm');
  const newsletterEmail = $('#newsletterEmail');

  let tocHeadings = [];

  /* ---------- 3. Komponen bersama ---------- */
  function renderAuthor(authorKey, small = false) {
    const author = AUTHORS[authorKey];
    return `
      <div class="author${small ? ' author--sm' : ''}">
        <img class="author__avatar" src="${author.avatar}" alt="" width="${small ? 34 : 42}" height="${small ? 34 : 42}" loading="lazy">
        <div class="author__info">
          <span class="author__name">${escapeHTML(author.name)}</span>
          <span class="author__role">${escapeHTML(author.role)}</span>
        </div>
      </div>`;
  }

  function renderPostCard(article, index = 0) {
    return `
      <article class="post-card" style="--i:${index}">
        <div class="post-card__media">
          <a href="${articleHref(article)}" tabindex="-1" aria-hidden="true">
            <img src="${article.image}" alt="${escapeHTML(article.imageAlt)}" loading="lazy" decoding="async">
          </a>
          <button class="bookmark-btn" type="button" data-bookmark="${article.slug}" aria-pressed="false" aria-label="Simpan artikel: ${escapeHTML(article.title)}" title="Simpan artikel">
            ${icon('bookmark')}
          </button>
        </div>
        <div class="post-card__meta">
          <span class="cat-label">${escapeHTML(article.category)}</span>
          <span class="meta__dot" aria-hidden="true"></span>
          <span>${formatDate(article.date, true)}</span>
          <span class="meta__dot" aria-hidden="true"></span>
          <span>${article.readTime} menit baca</span>
        </div>
        <h3 class="post-card__title"><a href="${articleHref(article)}">${escapeHTML(article.title)}</a></h3>
        <p class="post-card__excerpt">${escapeHTML(article.excerpt)}</p>
        <div class="post-card__footer">
          ${renderAuthor(article.author, true)}
          <a class="post-card__arrow" href="${articleHref(article)}" aria-label="Baca artikel: ${escapeHTML(article.title)}">${icon('arrow-up-right')}</a>
        </div>
      </article>`;
  }

  /* ---------- 4. Render beranda ---------- */
  function renderFeatured() {
    const a = FEATURED;
    $('#featuredMount').innerHTML = `
      <article class="featured-card">
        <a class="featured-card__media" href="${articleHref(a)}" aria-label="Baca artikel utama: ${escapeHTML(a.title)}">
          <span class="featured-card__badge"><span class="pill pill--white">Liputan Utama</span></span>
          <img src="${a.image}" alt="${escapeHTML(a.imageAlt)}" width="1280" height="720" fetchpriority="high" decoding="async">
          <span class="featured-card__read">${icon('clock')}${a.readTime} menit baca</span>
        </a>
        <div class="featured-card__body">
          <div class="featured-card__meta">
            <span class="cat-label">${escapeHTML(a.category)}</span>
            <span class="meta__dot" aria-hidden="true"></span>
            <span>${formatDate(a.date)}</span>
            <span class="meta__dot" aria-hidden="true"></span>
            <span>${a.readTime} menit baca</span>
          </div>
          <h1 class="featured-card__title"><a href="${articleHref(a)}">${escapeHTML(a.title)}</a></h1>
          <p class="featured-card__excerpt">${escapeHTML(a.excerpt)}</p>
          <div class="featured-card__footer">
            ${renderAuthor(a.author)}
            <a class="btn btn--primary" href="${articleHref(a)}">Baca artikel lengkap ${icon('arrow-right', 'icon--shift')}</a>
          </div>
        </div>
      </article>`;
  }

  function renderEditorPicks() {
    $('#editorList').innerHTML = EDITOR_PICKS.map((a, index) => `
      <li class="editor-item">
        <a class="editor-item__link" href="${articleHref(a)}">
          <span class="editor-item__num" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
          <span class="editor-item__media"><img src="${a.image}" alt="" width="88" height="88" loading="lazy"></span>
          <span class="editor-item__content">
            <span class="editor-item__cat">${escapeHTML(a.category)}</span>
            <span class="editor-item__title">${escapeHTML(a.title)}</span>
            <span class="editor-item__meta">${formatDate(a.date, true)} · ${a.readTime} menit baca</span>
          </span>
        </a>
      </li>`).join('');
  }

  function countFor(category) {
    if (category === 'Semua') return GRID_ARTICLES.length;
    return GRID_ARTICLES.filter((a) => a.category === category).length;
  }

  function renderCategoryControls() {
    const chip = (category) => {
      const active = state.category === category;
      return `<button class="chip${active ? ' is-active' : ''}" type="button" data-category="${escapeHTML(category)}" aria-pressed="${active}">${escapeHTML(category)} <span class="chip__count">${countFor(category)}</span></button>`;
    };

    $('#categoryChips').innerHTML = ['Semua', ...CATEGORIES].map(chip).join('');
    $('#mobileCategoryChips').innerHTML = ['Semua', ...CATEGORIES].map(chip).join('');

    $('#categoryMenuList').innerHTML = CATEGORIES.map((category) => {
      const active = state.category === category;
      return `<button class="category-menu__item${active ? ' is-active' : ''}" type="button" data-category="${escapeHTML(category)}" aria-current="${active ? 'true' : 'false'}">${escapeHTML(category)} <span>${countFor(category)}</span></button>`;
    }).join('');

    $('#footerTopics').innerHTML = CATEGORIES.map((category) =>
      `<li><a class="footer-link" href="#/" data-category="${escapeHTML(category)}">${escapeHTML(category)}</a></li>`
    ).join('');
  }

  function syncCategoryControls() {
    $$('#categoryChips [data-category], #mobileCategoryChips [data-category]').forEach((btn) => {
      const active = btn.dataset.category === state.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    $$('#categoryMenuList [data-category]').forEach((btn) => {
      const active = btn.dataset.category === state.category;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    });
  }

  function filteredArticles() {
    return state.category === 'Semua'
      ? GRID_ARTICLES
      : GRID_ARTICLES.filter((a) => a.category === state.category);
  }

  function renderArticles() {
    const list = filteredArticles();
    const visible = list.slice(0, state.visibleCount);
    const grid = $('#articleGrid');
    const empty = list.length === 0;

    grid.innerHTML = visible.map((a, index) => renderPostCard(a, index)).join('');
    grid.hidden = empty;
    $('#articleEmpty').hidden = !empty;

    const remaining = Math.max(0, list.length - visible.length);
    $('#loadMoreWrap').hidden = remaining === 0;
    $('#loadMoreBtn').setAttribute('aria-label', `Muat lebih banyak artikel (${remaining} tersisa)`);
    $('#articleCount').textContent = empty
      ? 'Tidak ada artikel'
      : `Menampilkan ${visible.length} dari ${list.length} artikel`;

    syncBookmarks();
  }

  function applyCategory(category) {
    state.category = CATEGORIES.includes(category) ? category : 'Semua';
    state.visibleCount = PAGE_SIZE;
    syncCategoryControls();
    renderArticles();
  }

  /* ---------- 5. Bookmark (tersimpan) ---------- */
  function syncBookmarks() {
    const count = state.saved.size;

    $$('[data-saved-count]').forEach((el) => {
      el.textContent = String(count);
      el.hidden = count === 0;
    });

    const savedLink = $('#savedLink');
    if (savedLink) savedLink.setAttribute('aria-label', count ? `Artikel tersimpan (${count})` : 'Artikel tersimpan');

    $$('[data-bookmark]').forEach((btn) => {
      const slug = btn.dataset.bookmark;
      const article = getArticle(slug);
      const isSaved = state.saved.has(slug);
      const title = article ? article.title : '';

      btn.classList.toggle('is-saved', isSaved);
      btn.setAttribute('aria-pressed', String(isSaved));
      btn.title = isSaved ? 'Hapus dari tersimpan' : 'Simpan artikel';

      if (btn.hasAttribute('data-bookmark-main')) {
        btn.setAttribute('aria-label', isSaved ? 'Hapus artikel ini dari daftar tersimpan' : 'Simpan artikel ini untuk dibaca nanti');
        const label = btn.querySelector('[data-bookmark-text]');
        if (label) label.textContent = isSaved ? 'Tersimpan' : 'Simpan artikel';
      } else {
        btn.setAttribute('aria-label', isSaved ? `Hapus artikel dari tersimpan: ${title}` : `Simpan artikel: ${title}`);
      }
    });
  }

  function toggleSaved(slug) {
    const article = getArticle(slug);
    if (!article) return;

    const wasSaved = state.saved.has(slug);
    if (wasSaved) state.saved.delete(slug);
    else state.saved.add(slug);

    persistSaved();
    showToast(
      wasSaved ? 'Artikel dihapus dari daftar tersimpan.' : 'Artikel disimpan. Temukan di halaman Tersimpan.',
      wasSaved ? 'info' : 'check'
    );

    if (state.view === 'saved') renderSaved();
    else syncBookmarks();
  }

  function renderSaved() {
    const savedArticles = ARTICLES.filter((a) => state.saved.has(a.slug));
    const grid = $('#savedGrid');

    grid.innerHTML = savedArticles.map((a, index) => renderPostCard(a, index)).join('');
    grid.hidden = savedArticles.length === 0;
    $('#savedEmpty').hidden = savedArticles.length > 0;
    $('#savedCountText').textContent = savedArticles.length === 0
      ? 'Kumpulan tulisan yang ingin kamu baca lagi nanti.'
      : `${savedArticles.length} tulisan tersimpan di perangkat ini. Tekan ikon pita untuk menghapusnya dari daftar.`;

    syncBookmarks();
  }

  /* ---------- 6. Halaman artikel ---------- */
  const articleUrl = (article) => `${window.location.href.split('#')[0]}#/artikel/${article.slug}`;

  function buildArticleBody(article) {
    const headings = [];
    let headingIndex = 0;

    const html = article.content.map((block) => {
      if (block.type === 'h2') {
        headingIndex += 1;
        const id = `bagian-${headingIndex}`;
        headings.push({ id, text: block.text });
        return `<h2 id="${id}">${inline(block.text)}</h2>`;
      }
      if (block.type === 'quote') {
        return `<blockquote class="pull-quote"><p>${inline(block.text)}</p></blockquote>`;
      }
      if (block.type === 'list') {
        return `<ul class="article__list">${block.items.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`;
      }
      return `<p>${inline(block.text)}</p>`;
    }).join('\n');

    return { html, headings };
  }

  function renderArticle(article) {
    const author = AUTHORS[article.author];
    const { html, headings } = buildArticleBody(article);
    const url = articleUrl(article);
    const shareText = encodeURIComponent(`${article.title} — Titik Merah`);
    const shareUrl = encodeURIComponent(url);
    const waHref = `https://wa.me/?text=${encodeURIComponent(`${article.title} ${url}`)}`;
    const xHref = `https://twitter.com/intent/tweet?text=${shareText}&amp;url=${shareUrl}`;
    const coverPos = article.coverPosition ? ` style="--cover-pos: ${escapeHTML(article.coverPosition)}"` : '';

    const related = GRID_ARTICLES
      .filter((a) => a.slug !== article.slug)
      .sort((a, b) =>
        (Number(b.category === article.category) - Number(a.category === article.category)) ||
        (new Date(b.date) - new Date(a.date)))
      .slice(0, 3);

    $('#articleContent').innerHTML = `
      <article class="article">
        <div class="container">
          <div class="article__topbar">
            <a class="back-link" href="#/">${icon('arrow-left')}Kembali ke beranda</a>
            <div class="article__actions">
              <button class="btn btn--outline" type="button" data-bookmark="${article.slug}" data-bookmark-main aria-pressed="false" title="Simpan artikel">
                ${icon('bookmark')}<span data-bookmark-text>Simpan artikel</span>
              </button>
              <button class="btn btn--primary" type="button" data-copy-link="${article.slug}" title="Salin tautan artikel">
                ${icon('link')}Salin tautan
              </button>
            </div>
          </div>

          <header class="article__header">
            <div class="article__meta">
              <span class="pill pill--red">${escapeHTML(article.category)}</span>
              <span>${formatDate(article.date)}</span>
              <span class="meta__dot" aria-hidden="true"></span>
              <span>${article.readTime} menit baca</span>
            </div>
            <h1 class="article__title">${escapeHTML(article.title)}</h1>
            <p class="article__excerpt">${escapeHTML(article.excerpt)}</p>
            <div class="article__byline">
              ${renderAuthor(article.author)}
              <span class="article__byline-sep" aria-hidden="true"></span>
              <span class="article__date">${formatDate(article.date)} · ${article.readTime} menit baca</span>
            </div>
          </header>

          <figure class="article__cover">
            <div class="article__cover-frame">
              <img src="${article.image}" alt="${escapeHTML(article.imageAlt)}"${coverPos} decoding="async">
            </div>
            <figcaption>Ilustrasi: ${escapeHTML(article.imageAlt)}</figcaption>
          </figure>

          <div class="article__layout">
            <aside class="article__toc" aria-label="Daftar isi artikel">
              <p class="toc__label">Dalam tulisan ini</p>
              <nav class="toc__nav" aria-label="Bagian artikel">
                ${headings.map((item, index) => `<button class="toc__link${index === 0 ? ' is-active' : ''}" type="button" data-toc="${item.id}">${escapeHTML(item.text)}</button>`).join('')}
              </nav>
              <div class="toc__meta">
                <span>${icon('clock')}${article.readTime} menit baca</span>
                <span>${icon('edit')}Ditulis oleh ${escapeHTML(author.name)}</span>
              </div>
            </aside>

            <div class="article__body">
              ${html}
              <div class="article__tags">
                <span class="article__tags-label">Tag</span>
                ${article.tags.map((tag) => `<span class="tag">${escapeHTML(tag)}</span>`).join('')}
              </div>

              <div class="article__share-row">
                <span class="article__share-label">Bagikan tulisan ini</span>
                <div class="share-buttons">
                  <button class="share-btn" type="button" data-copy-link="${article.slug}" aria-label="Salin tautan artikel" title="Salin tautan">${icon('link')}</button>
                  <a class="share-btn" href="${waHref}" target="_blank" rel="noopener noreferrer" aria-label="Bagikan ke WhatsApp" title="Bagikan ke WhatsApp">${icon('chat')}</a>
                  <a class="share-btn" href="${xHref}" target="_blank" rel="noopener noreferrer" aria-label="Bagikan ke X" title="Bagikan ke X">${icon('x')}</a>
                </div>
              </div>

              <aside class="author-card" aria-label="Tentang penulis">
                <img class="author-card__avatar" src="${author.avatar}" alt="" width="66" height="66" loading="lazy">
                <div>
                  <p class="author-card__label">Ditulis oleh</p>
                  <p class="author-card__name">${escapeHTML(author.name)}</p>
                  <p class="author-card__bio">${escapeHTML(author.bio)}</p>
                </div>
              </aside>
            </div>
          </div>
        </div>

        <section class="article__related" aria-labelledby="relatedTitle">
          <div class="container">
            <div class="section-head section-head--compact">
              <div>
                <p class="eyebrow"><span class="eyebrow__dot"></span>Lanjutkan Membaca</p>
                <h2 class="section-title" id="relatedTitle">Tulisan terkait</h2>
              </div>
              <a class="link-arrow" href="#/" data-scroll="#artikel">Lihat semua artikel ${icon('arrow-up-right')}</a>
            </div>
            <div class="article-grid">
              ${related.map((a, index) => renderPostCard(a, index)).join('')}
            </div>
          </div>
        </section>
      </article>`;

    tocHeadings = headings.map((item) => document.getElementById(item.id)).filter(Boolean);
    syncBookmarks();
  }

  function renderNotFound() {
    tocHeadings = [];
    $('#articleContent').innerHTML = `
      <div class="container">
        <div class="not-found">
          <span class="not-found__code" aria-hidden="true">404</span>
          <h1>Halaman yang kamu cari tidak ditemukan</h1>
          <p>Mungkin tautannya sudah berubah, atau artikel yang kamu cari belum pernah terbit. Mari kembali dan pilih bacaan lain.</p>
          <a class="btn btn--primary" href="#/">${icon('arrow-left')}Kembali ke beranda</a>
        </div>
      </div>`;
  }

  /* ---------- 7. Navigasi, router, & posisi gulir ---------- */
  const views = {
    home: $('#view-home'),
    article: $('#view-article'),
    saved: $('#view-saved')
  };

  function showView(name) {
    const articleLike = name === 'article' || name === 'notfound';
    views.home.hidden = name !== 'home';
    views.article.hidden = !articleLike;
    views.saved.hidden = name !== 'saved';
    document.body.dataset.view = name;
  }

  function parseRoute() {
    const hash = window.location.hash || '';
    if (hash === '' || hash === '#' || hash === '#/') return { name: 'home' };
    if (hash === '#/tersimpan') return { name: 'saved' };

    const match = /^#\/artikel\/([^/?#]+)\/?$/.exec(hash);
    if (match) {
      let slug = match[1];
      try { slug = decodeURIComponent(slug); } catch (err) { /* biarkan slug apa adanya */ }
      return { name: 'article', slug };
    }
    return { name: 'notfound' };
  }

  function jumpToTop() {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  }

  function scrollToTarget(target) {
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
    if (!target || target === 'top') {
      window.scrollTo({ top: 0, left: 0, behavior });
      return;
    }
    let el = null;
    try { el = document.querySelector(target); } catch (err) { el = null; }
    if (el) el.scrollIntoView({ behavior, block: 'start' });
  }

  function setActiveNav(key) {
    $$('.nav-link[data-nav]').forEach((link) => {
      const active = link.dataset.nav === key;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    $$('.mobile-nav__link[data-mobile-nav]').forEach((link) => {
      const active = link.dataset.mobileNav === key;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    const savedLink = $('#savedLink');
    if (savedLink) {
      savedLink.classList.toggle('is-active', key === 'saved');
      if (key === 'saved') savedLink.setAttribute('aria-current', 'page');
      else savedLink.removeAttribute('aria-current');
    }
  }

  function navigateHome() {
    const hash = window.location.hash;
    if (hash === '' || hash === '#' || hash === '#/') handleRoute();
    else window.location.hash = '#/';
  }

  function goToSection(target) {
    const destination = target || 'top';
    if (state.view === 'home') {
      scrollToTarget(destination);
      return;
    }
    state.pendingScroll = destination;
    navigateHome();
  }

  function handleCategorySelect(category, source) {
    const next = CATEGORIES.includes(category) ? category : 'Semua';
    closeCategoryMenu();
    if (source === 'menu') closeMenu();

    if (state.view === 'home') {
      applyCategory(next);
      scrollToTarget('#artikel');
    } else {
      state.pendingCategory = next;
      state.pendingScroll = '#artikel';
      navigateHome();
    }
  }

  function openArticle(slug) {
    if (!slug) return;
    const targetHash = `#/artikel/${slug}`;
    closeSearch();
    closeMenu();
    if (window.location.hash === targetHash) handleRoute();
    else window.location.hash = targetHash;
  }

  let firstRoute = true;

  function handleRoute() {
    const route = parseRoute();
    closeCategoryMenu();
    let resolvedView = route.name;

    if (route.name === 'home') {
      showView('home');
      document.title = SITE_TITLE;
      setActiveNav(state.pendingNav || 'home');
      state.pendingNav = null;

      if (state.pendingCategory) {
        state.category = state.pendingCategory;
        state.pendingCategory = null;
        state.visibleCount = PAGE_SIZE;
        syncCategoryControls();
        renderArticles();
      }
    } else if (route.name === 'saved') {
      showView('saved');
      document.title = 'Artikel Tersimpan — Titik Merah';
      setActiveNav('saved');
      renderSaved();
    } else if (route.name === 'article') {
      const article = getArticle(route.slug);
      if (article) {
        renderArticle(article);
        document.title = `${article.title} — Titik Merah`;
        setActiveNav(null);
        showView('article');
      } else {
        resolvedView = 'notfound';
        renderNotFound();
        document.title = 'Artikel tidak ditemukan — Titik Merah';
        setActiveNav(null);
        showView('notfound');
      }
    } else {
      resolvedView = 'notfound';
      renderNotFound();
      document.title = 'Halaman tidak ditemukan — Titik Merah';
      setActiveNav(null);
      showView('notfound');
    }

    state.view = resolvedView;
    jumpToTop();

    const pendingScroll = state.pendingScroll;
    state.pendingScroll = null;
    if (pendingScroll) requestAnimationFrame(() => scrollToTarget(pendingScroll));

    updateReadingProgress();
    if (resolvedView === 'article') {
      requestAnimationFrame(() => {
        updateActiveToc();
        updateReadingProgress();
      });
    }

    if (!firstRoute) {
      const main = $('#main');
      if (main) main.focus({ preventScroll: true });
    }
    firstRoute = false;
  }

  /* ---------- 8. Progres baca & daftar isi ---------- */
  function updateReadingProgress() {
    const bar = $('#readingProgressBar');
    if (!bar) return;
    if (state.view !== 'article') {
      bar.style.width = '0%';
      return;
    }
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const max = doc.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, scrollTop / max)) : 0;
    bar.style.width = `${(progress * 100).toFixed(2)}%`;
  }

  function updateActiveToc() {
    if (!tocHeadings.length) return;

    const offset = 150;
    let currentId = tocHeadings[0].id;

    for (const heading of tocHeadings) {
      if (heading.getBoundingClientRect().top - offset <= 0) currentId = heading.id;
      else break;
    }

    const doc = document.documentElement;
    if (window.innerHeight + (window.scrollY || doc.scrollTop || 0) >= doc.scrollHeight - 4) {
      currentId = tocHeadings[tocHeadings.length - 1].id;
    }

    $$('.toc__link').forEach((btn) => {
      const active = btn.dataset.toc === currentId;
      btn.classList.toggle('is-active', active);
      if (active) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
  }

  let scrollTicking = false;
  function onScroll() {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      scrollTicking = false;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      const header = $('#siteHeader');
      if (header) header.classList.toggle('is-scrolled', y > 10);
      updateReadingProgress();
      if (state.view === 'article') updateActiveToc();
    });
  }

  /* ---------- 9. Toast, salin tautan, & newsletter ---------- */
  function showToast(message, variant = 'check') {
    const region = $('#toastRegion');
    if (!region) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.innerHTML = `${icon(variant === 'info' ? 'info' : 'check-circle')}<span>${escapeHTML(message)}</span>`;
    region.appendChild(toast);

    while (region.children.length > 3) region.firstElementChild.remove();

    let removed = false;
    const remove = () => {
      if (removed) return;
      removed = true;
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 300);
    };
    window.setTimeout(remove, 3200);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* lanjut ke cara cadangan */ }

    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.top = '-1000px';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      helper.setSelectionRange(0, helper.value.length);
      const ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  async function handleCopyLink(slug) {
    const article = getArticle(slug);
    const text = article ? articleUrl(article) : window.location.href;
    const success = await copyText(text);
    if (success) showToast('Tautan artikel berhasil disalin.', 'check');
    else showToast('Tautan tidak dapat disalin otomatis. Silakan salin dari bilah alamat.', 'info');
  }

  function clearNewsletterError() {
    const field = $('#newsletterField');
    const error = $('#newsletterError');
    if (!field.classList.contains('is-error')) return;
    field.classList.remove('is-error');
    error.hidden = true;
    error.innerHTML = '';
    newsletterEmail.removeAttribute('aria-invalid');
  }

  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const field = $('#newsletterField');
      const error = $('#newsletterError');
      const value = newsletterEmail.value.trim();
      let message = '';

      if (!value) message = 'Tulis alamat emailmu dulu, ya.';
      else if (!EMAIL_PATTERN.test(value)) message = 'Format email belum tepat. Contoh: nama@email.com';

      if (message) {
        error.innerHTML = `${icon('info')}<span>${escapeHTML(message)}</span>`;
        error.hidden = false;
        field.classList.add('is-error');
        newsletterEmail.setAttribute('aria-invalid', 'true');
        newsletterEmail.focus();
        return;
      }

      error.hidden = true;
      error.innerHTML = '';
      field.classList.remove('is-error');
      newsletterEmail.removeAttribute('aria-invalid');

      newsletterForm.hidden = true;
      $('#newsletterSuccess').hidden = false;
      showToast('Berhasil berlangganan Surat Minggu Pagi. Sampai jumpa di kotak masukmu!', 'check');
    });

    newsletterEmail.addEventListener('input', clearNewsletterError);
  }

  /* ---------- 10. Dialog, dropdown, & pencarian ---------- */
  function openDialogEl(dialog) {
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') {
      try {
        dialog.showModal();
        return;
      } catch (err) { /* jatuh ke cara cadangan */ }
    }
    dialog.setAttribute('open', '');
  }

  function closeDialogEl(dialog) {
    if (!dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function syncModalState() {
    document.body.classList.toggle('modal-open', Boolean(searchDialog.open || menuDialog.open));
  }

  function isCategoryMenuOpen() {
    return !$('#categoryMenu').hidden;
  }

  function openCategoryMenu() {
    $('#categoryMenu').hidden = false;
    $('#categoryToggle').setAttribute('aria-expanded', 'true');
  }

  function closeCategoryMenu() {
    const menu = $('#categoryMenu');
    if (menu.hidden) return;
    menu.hidden = true;
    $('#categoryToggle').setAttribute('aria-expanded', 'false');
  }

  function openSearch() {
    if (menuDialog.open) closeMenu();
    openDialogEl(searchDialog);
    syncModalState();
    searchInput.value = '';
    renderSearch('');
    const body = $('.search-dialog__body');
    if (body) body.scrollTop = 0;
    requestAnimationFrame(() => searchInput.focus());
  }

  function closeSearch() {
    if (!searchDialog.open) return;
    closeDialogEl(searchDialog);
    syncModalState();
  }

  function openMenu() {
    if (searchDialog.open) closeSearch();
    openDialogEl(menuDialog);
    syncModalState();
  }

  function closeMenu() {
    if (!menuDialog.open) return;
    closeDialogEl(menuDialog);
    syncModalState();
  }

  function normalize(value) {
    return String(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function searchArticles(rawQuery) {
    const query = normalize(rawQuery.trim());
    if (!query) return [];
    const terms = query.split(/\s+/).filter(Boolean);

    return ARTICLES.map((article) => {
      const author = AUTHORS[article.author];
      const title = normalize(article.title);
      const category = normalize(article.category);
      const tags = (article.tags || []).map(normalize);
      const haystack = [title, category, normalize(author.name), normalize(article.excerpt), tags.join(' ')].join(' ');

      if (!terms.every((term) => haystack.includes(term))) return null;

      let score = 0;
      if (title === query) score += 20;
      else if (title.startsWith(query)) score += 12;
      else if (title.includes(query)) score += 8;
      if (category === query) score += 6;
      if (tags.includes(query)) score += 5;
      terms.forEach((term) => {
        if (title.includes(term)) score += 2;
        if (tags.some((tag) => tag.includes(term))) score += 1;
      });

      return { article, score };
    })
      .filter(Boolean)
      .sort((a, b) => (b.score - a.score) || (new Date(b.article.date) - new Date(a.article.date)))
      .map((entry) => entry.article);
  }

  /* Bagi teks asli lebih dulu, escape tiap potongan, lalu bungkus bagian yang cocok dengan <mark>. */
  function highlight(text, terms) {
    const source = String(text);
    const safeTerms = terms
      .filter(Boolean)
      .slice()
      .sort((a, b) => b.length - a.length)
      .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (!safeTerms.length) return escapeHTML(source);

    let regex;
    try {
      regex = new RegExp(`(${safeTerms.join('|')})`, 'gi');
    } catch (err) {
      return escapeHTML(source);
    }

    return source
      .split(regex)
      .map((part, index) => (index % 2 === 1 ? `<mark>${escapeHTML(part)}</mark>` : escapeHTML(part)))
      .join('');
  }

  function renderSearchChips() {
    $('#searchTermChips').innerHTML = SEARCH_TERMS.map((term) =>
      `<button class="chip" type="button" data-search-term="${escapeHTML(term)}">${escapeHTML(term)}</button>`
    ).join('');
  }

  function setSearchActive(index, shouldScroll = true) {
    const s = state.search;
    const items = $$('#searchResults .search-result');
    if (!items.length) {
      s.activeIndex = -1;
      return;
    }
    s.activeIndex = ((index % items.length) + items.length) % items.length;
    items.forEach((item, i) => {
      const active = i === s.activeIndex;
      item.classList.toggle('is-active', active);
      if (active && shouldScroll) item.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderSearch(rawQuery) {
    const q = rawQuery.trim();
    const s = state.search;
    s.query = q;

    const hasQuery = q.length > 0;
    $('#searchSuggestions').hidden = hasQuery;

    if (!hasQuery) {
      s.results = [];
      s.activeIndex = -1;
      $('#searchResultsWrap').hidden = true;
      $('#searchEmpty').hidden = true;
      $('#searchResults').innerHTML = '';
      return;
    }

    const found = searchArticles(q);
    const results = found.slice(0, SEARCH_LIMIT);
    s.results = results;
    s.activeIndex = results.length ? 0 : -1;

    if (!results.length) {
      $('#searchResultsWrap').hidden = true;
      $('#searchEmpty').hidden = false;
      $('#searchResults').innerHTML = '';
      return;
    }

    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    $('#searchEmpty').hidden = true;
    $('#searchResultsWrap').hidden = false;
    $('#searchResultsLabel').textContent = found.length > SEARCH_LIMIT
      ? `Menampilkan ${results.length} dari ${found.length} artikel`
      : `${found.length} artikel ditemukan`;

    $('#searchResults').innerHTML = results.map((article, index) => `
      <a class="search-result${index === 0 ? ' is-active' : ''}" href="${articleHref(article)}" data-search-result="${index}">
        <span class="search-result__media"><img src="${article.image}" alt="" loading="lazy"></span>
        <span class="search-result__content">
          <span class="search-result__cat">${highlight(article.category, terms)}</span>
          <span class="search-result__title">${highlight(article.title, terms)}</span>
          <span class="search-result__meta">${escapeHTML(AUTHORS[article.author].name)} · ${formatDate(article.date, true)} · ${article.readTime} menit baca</span>
        </span>
        <span class="search-result__arrow" aria-hidden="true">${icon('arrow-up-right')}</span>
      </a>`).join('');
  }

  function applySearchTerm(term) {
    searchInput.value = term;
    renderSearch(term);
    searchInput.focus();
  }

  /* ---------- 11. Event global ---------- */
  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    /* Dropdown kategori: tutup saat klik di luar, buka/tutup lewat tombolnya */
    if (!target.closest('.nav-dropdown')) closeCategoryMenu();
    if (target.closest('#categoryToggle')) {
      if (isCategoryMenuOpen()) closeCategoryMenu();
      else openCategoryMenu();
      return;
    }

    /* Tautan lewati ke konten utama (jangan ubah hash) */
    if (target.closest('.skip-link')) {
      e.preventDefault();
      const main = $('#main');
      if (main) {
        main.focus({ preventScroll: true });
        main.scrollIntoView({ block: 'start' });
      }
      return;
    }

    /* Simpan / hapus bookmark */
    const bookmarkBtn = target.closest('[data-bookmark]');
    if (bookmarkBtn) {
      e.preventDefault();
      toggleSaved(bookmarkBtn.dataset.bookmark);
      return;
    }

    /* Salin tautan artikel */
    const copyBtn = target.closest('[data-copy-link]');
    if (copyBtn) {
      e.preventDefault();
      handleCopyLink(copyBtn.dataset.copyLink);
      return;
    }

    /* Daftar isi artikel */
    const tocBtn = target.closest('[data-toc]');
    if (tocBtn) {
      e.preventDefault();
      const heading = document.getElementById(tocBtn.dataset.toc);
      if (heading) heading.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      return;
    }

    /* Chip topik pencarian */
    const termBtn = target.closest('[data-search-term]');
    if (termBtn) {
      e.preventDefault();
      applySearchTerm(termBtn.dataset.searchTerm);
      return;
    }

    /* Hasil pencarian: tutup dialog, biarkan tautan hash bernavigasi */
    if (target.closest('[data-search-result]')) {
      closeSearch();
      return;
    }

    /* Dialog pencarian */
    if (target.closest('[data-open-search]')) {
      e.preventDefault();
      openSearch();
      return;
    }
    if (target.closest('[data-close-search]')) {
      e.preventDefault();
      closeSearch();
      return;
    }

    /* Dialog menu seluler */
    if (target.closest('[data-open-menu]')) {
      e.preventDefault();
      openMenu();
      return;
    }
    if (target.closest('[data-close-menu]')) {
      e.preventDefault();
      closeMenu();
      return;
    }
    if (target.closest('[data-menu-link]')) closeMenu();

    /* Artikel unggulan dari topbar */
    const openArticleTrigger = target.closest('[data-open-article]');
    if (openArticleTrigger) {
      e.preventDefault();
      openArticle(openArticleTrigger.dataset.openArticle);
      return;
    }

    /* Filter kategori (chip, menu dropdown, chip menu seluler, topik footer) */
    const categoryTrigger = target.closest('[data-category]');
    if (categoryTrigger) {
      e.preventDefault();
      handleCategorySelect(categoryTrigger.dataset.category, categoryTrigger.closest('#menuDialog') ? 'menu' : 'filter');
      return;
    }

    /* Reset filter ke "Semua" */
    if (target.closest('[data-reset-filter]')) {
      e.preventDefault();
      applyCategory('Semua');
      return;
    }

    /* Jelajahi artikel dari halaman tersimpan */
    if (target.closest('[data-explore]')) {
      e.preventDefault();
      if (state.view === 'home') scrollToTarget('#artikel');
      else {
        state.pendingScroll = '#artikel';
        navigateHome();
      }
      return;
    }

    /* Smooth scroll terdelegasi */
    const scrollTrigger = target.closest('[data-scroll]');
    if (scrollTrigger) {
      e.preventDefault();
      const navKey = scrollTrigger.dataset.nav || scrollTrigger.dataset.mobileNav;
      if (navKey) {
        if (state.view === 'home') setActiveNav(navKey);
        else state.pendingNav = navKey;
      }
      goToSection(scrollTrigger.dataset.scroll);
      return;
    }

    /* Logo / brand */
    const brand = target.closest('[data-brand]');
    if (brand) {
      if (state.view === 'home') {
        e.preventDefault();
        setActiveNav('home');
        scrollToTarget('top');
      }
      return;
    }

    /* Tautan beranda lain (mis. "Beranda" di navigasi) */
    const homeLink = target.closest('a[href="#/"]');
    if (homeLink && state.view === 'home') {
      e.preventDefault();
      const navKey = homeLink.dataset.nav || homeLink.dataset.mobileNav;
      if (navKey) setActiveNav(navKey);
      scrollToTarget('top');
    }
  });

  document.addEventListener('keydown', (e) => {
    /* Ctrl/Cmd + K → buka/tutup pencarian */
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault();
      if (searchDialog.open) closeSearch();
      else openSearch();
      return;
    }

    /* Esc → tutup lapisan teratas */
    if (e.key === 'Escape') {
      if (searchDialog.open) {
        closeSearch();
        return;
      }
      if (menuDialog.open) {
        closeMenu();
        return;
      }
      if (isCategoryMenuOpen()) {
        const inside = $('#categoryMenu').contains(document.activeElement);
        closeCategoryMenu();
        if (inside) $('#categoryToggle').focus();
      }
      return;
    }

    /* "/" → buka pencarian saat tidak sedang mengetik */
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const active = document.activeElement;
      const tag = active ? active.tagName : '';
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(active && active.isContentEditable);
      if (typing || searchDialog.open || menuDialog.open) return;
      e.preventDefault();
      openSearch();
    }
  });

  searchInput.addEventListener('input', () => renderSearch(searchInput.value));

  searchInput.addEventListener('keydown', (e) => {
    const s = state.search;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (s.results.length) {
        if (s.activeIndex < 0) setSearchActive(0);
        else setSearchActive(s.activeIndex + 1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (s.results.length) setSearchActive(s.activeIndex <= 0 ? s.results.length - 1 : s.activeIndex - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const article = s.results[s.activeIndex];
      if (article) openArticle(article.slug);
    }
  });

  $('#searchResults').addEventListener('mouseover', (e) => {
    const item = e.target instanceof Element ? e.target.closest('.search-result') : null;
    if (!item) return;
    const index = Number(item.dataset.searchResult);
    if (Number.isInteger(index) && index !== state.search.activeIndex) setSearchActive(index, false);
  });

  searchDialog.addEventListener('click', (e) => {
    if (e.target === searchDialog) closeSearch();
  });
  menuDialog.addEventListener('click', (e) => {
    if (e.target === menuDialog) closeMenu();
  });
  searchDialog.addEventListener('close', syncModalState);
  menuDialog.addEventListener('close', syncModalState);

  $('#loadMoreBtn').addEventListener('click', () => {
    state.visibleCount = Math.min(state.visibleCount + PAGE_SIZE, filteredArticles().length);
    renderArticles();
  });

  window.addEventListener('hashchange', handleRoute);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------- 12. Inisialisasi ---------- */
  function init() {
    renderFeatured();
    renderEditorPicks();
    renderCategoryControls();
    renderArticles();
    renderSearchChips();
    syncBookmarks();
    handleRoute();
    onScroll();
  }

  init();
})();
