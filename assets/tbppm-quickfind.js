/* ==========================================================================
   KNCV TB Plus — TBPPM Quick-Find Command Palette & Recent History
   Lightweight, keyboard-first search across 13 collections, 47 subfolders,
   and 860 documents. Lazy-loads assets/tbppm-library.json on first open.
   ========================================================================== */
(function () {
  var RECENT_KEY = 'tbppm_recent_v1';
  var MAX_RECENT = 5;

  function slugify(str) {
    return String(str)
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatSize(kb) {
    return kb >= 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB';
  }

  function encodeRel(rel) {
    return String(rel).split('/').map(encodeURIComponent).join('/');
  }

  // Recent items helper (exposed globally for hub & sub-pages)
  function getRecent() {
    try {
      var raw = localStorage.getItem(RECENT_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function addRecent(entry) {
    if (!entry || !entry.label || !entry.href) return;
    try {
      var list = getRecent().filter(function (x) { return x.href !== entry.href; });
      list.unshift({ label: entry.label, href: entry.href, kind: entry.kind || 'folder' });
      localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
    } catch (e) {}
  }

  window.TBPPMRecent = { get: getRecent, add: addRecent };

  // Quick-find modal state
  var overlay = null;
  var inputEl = null;
  var listEl = null;
  var countEl = null;
  var lastTrigger = null;
  var indexData = null;
  var folderData = null;
  var loading = false;
  var activeIdx = -1;
  var currentItems = [];

  function buildIndex(docs) {
    var map = {};
    docs.forEach(function (d) {
      if (!map[d.cat]) map[d.cat] = { name: d.cat, count: 0, subs: {} };
      map[d.cat].count++;
      if (d.sub) map[d.cat].subs[d.sub] = (map[d.cat].subs[d.sub] || 0) + 1;
    });
    folderData = Object.keys(map).sort().map(function (k) {
      var f = map[k];
      return {
        name: f.name,
        count: f.count,
        href: 'tbppm-' + slugify(f.name) + '.html',
        subs: Object.keys(f.subs).sort().map(function (s) {
          return {
            name: s,
            count: f.subs[s],
            cat: f.name,
            href: 'tbppm-' + slugify(f.name) + '.html?sub=' + encodeURIComponent(s)
          };
        })
      };
    });
    indexData = docs;
  }

  function ensureData(cb) {
    if (indexData) return cb();
    if (loading) return;
    loading = true;
    if (countEl) countEl.textContent = 'Loading library index...';
    fetch('assets/tbppm-library.json')
      .then(function (r) { return r.json(); })
      .then(function (docs) {
        loading = false;
        buildIndex(docs);
        cb();
      })
      .catch(function () {
        loading = false;
        if (countEl) countEl.textContent = 'Unable to load library index.';
      });
  }

  function ensureModal() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.className = 'tdl-qf-backdrop';
    overlay.id = 'tdl-qf-backdrop';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Quick search TBPPM Digital Library');
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="tdl-qf-dialog">' +
        '<div class="tdl-qf-head">' +
          '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>' +
          '<input type="search" id="tdl-qf-input" class="tdl-qf-input" placeholder="Search collections, subfolders, or document titles..." autocomplete="off" aria-label="Search TBPPM Digital Library">' +
          '<button type="button" class="tdl-qf-close" id="tdl-qf-close" aria-label="Close search">Esc</button>' +
        '</div>' +
        '<div class="tdl-qf-meta" id="tdl-qf-meta" aria-live="polite">Type to search across 860 documents and 13 collections.</div>' +
        '<div class="tdl-qf-results" id="tdl-qf-results" role="listbox"></div>' +
        '<div class="tdl-qf-foot">' +
          '<span><kbd>&uarr;</kbd><kbd>&darr;</kbd> Navigate &middot; <kbd>Enter</kbd> Open &middot; <kbd>Esc</kbd> Close</span>' +
          '<a id="tdl-qf-all-link" href="tbppm-library.html">Open full archive &rarr;</a>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    inputEl = overlay.querySelector('#tdl-qf-input');
    listEl = overlay.querySelector('#tdl-qf-results');
    countEl = overlay.querySelector('#tdl-qf-meta');

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });
    overlay.querySelector('#tdl-qf-close').addEventListener('click', closeModal);

    inputEl.addEventListener('input', function () {
      activeIdx = -1;
      renderResults();
    });

    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (currentItems.length) {
          activeIdx = (activeIdx + 1) % currentItems.length;
          syncActive();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (currentItems.length) {
          activeIdx = (activeIdx - 1 + currentItems.length) % currentItems.length;
          syncActive();
        }
      } else if (e.key === 'Enter') {
        if (activeIdx >= 0 && currentItems[activeIdx]) {
          e.preventDefault();
          openItem(currentItems[activeIdx]);
        } else {
          var q = inputEl.value.trim();
          if (q) {
            e.preventDefault();
            window.location.href = 'tbppm-library.html?q=' + encodeURIComponent(q);
          }
        }
      }
    });
  }

  function openItem(item) {
    addRecent({ label: item.label, href: item.href, kind: item.kind });
    if (item.external) {
      window.open(item.href, '_blank', 'noopener,noreferrer');
      closeModal();
    } else {
      window.location.href = item.href;
    }
  }

  function syncActive() {
    var nodes = listEl.querySelectorAll('.tdl-qf-row');
    nodes.forEach(function (n, idx) {
      var on = idx === activeIdx;
      n.classList.toggle('is-active', on);
      if (on) n.scrollIntoView({ block: 'nearest' });
    });
  }

  function renderResults() {
    if (!indexData || !folderData) return;
    var raw = inputEl.value.trim();
    var q = raw.toLowerCase();
    var allLink = overlay.querySelector('#tdl-qf-all-link');
    if (allLink) {
      allLink.href = raw ? 'tbppm-library.html?q=' + encodeURIComponent(raw) : 'tbppm-library.html';
    }

    currentItems = [];
    var html = '';

    if (!q) {
      var recent = getRecent();
      if (recent.length) {
        html += '<div class="tdl-qf-group">Recently opened</div>';
        recent.forEach(function (r) {
          var idx = currentItems.length;
          var isExt = r.href.indexOf('/tbppm-files/') === 0;
          currentItems.push({ label: r.label, href: r.href, kind: r.kind, external: isExt });
          html += '<button type="button" class="tdl-qf-row" data-idx="' + idx + '" role="option">' +
            '<span class="tdl-qf-tag">' + (r.kind === 'doc' ? 'File' : 'Folder') + '</span>' +
            '<span class="tdl-qf-title">' + escHtml(r.label) + '</span>' +
            '<span class="tdl-qf-sub">' + (isExt ? 'Open PDF' : 'Go to folder') + '</span>' +
          '</button>';
        });
      }
      html += '<div class="tdl-qf-group">Collections</div>';
      folderData.forEach(function (f) {
        var idx = currentItems.length;
        currentItems.push({ label: f.name, href: f.href, kind: 'folder', external: false });
        html += '<button type="button" class="tdl-qf-row" data-idx="' + idx + '" role="option">' +
          '<span class="tdl-qf-tag">Topic</span>' +
          '<span class="tdl-qf-title">' + escHtml(f.name) + '</span>' +
          '<span class="tdl-qf-sub">' + f.count + ' documents</span>' +
        '</button>';
      });
      countEl.textContent = '13 collections &middot; 860 indexed documents';
    } else {
      var matchedFolders = folderData.filter(function (f) {
        return f.name.toLowerCase().indexOf(q) !== -1;
      });
      var matchedSubs = [];
      folderData.forEach(function (f) {
        f.subs.forEach(function (s) {
          if (s.name.toLowerCase().indexOf(q) !== -1) matchedSubs.push(s);
        });
      });
      var matchedDocs = indexData.filter(function (d) {
        return d.title.toLowerCase().indexOf(q) !== -1 ||
          d.cat.toLowerCase().indexOf(q) !== -1 ||
          (d.sub && d.sub.toLowerCase().indexOf(q) !== -1);
      });

      if (matchedFolders.length) {
        html += '<div class="tdl-qf-group">Collections</div>';
        matchedFolders.slice(0, 6).forEach(function (f) {
          var idx = currentItems.length;
          currentItems.push({ label: f.name, href: f.href, kind: 'folder', external: false });
          html += '<button type="button" class="tdl-qf-row" data-idx="' + idx + '" role="option">' +
            '<span class="tdl-qf-tag">Topic</span>' +
            '<span class="tdl-qf-title">' + escHtml(f.name) + '</span>' +
            '<span class="tdl-qf-sub">' + f.count + ' documents</span>' +
          '</button>';
        });
      }

      if (matchedSubs.length) {
        html += '<div class="tdl-qf-group">Subfolders</div>';
        matchedSubs.slice(0, 8).forEach(function (s) {
          var idx = currentItems.length;
          currentItems.push({ label: s.name, href: s.href, kind: 'folder', external: false });
          html += '<button type="button" class="tdl-qf-row" data-idx="' + idx + '" role="option">' +
            '<span class="tdl-qf-tag">Sub</span>' +
            '<span class="tdl-qf-title">' + escHtml(s.name) + '</span>' +
            '<span class="tdl-qf-sub">' + escHtml(s.cat) + ' &middot; ' + s.count + '</span>' +
          '</button>';
        });
      }

      if (matchedDocs.length) {
        html += '<div class="tdl-qf-group">Documents (' + matchedDocs.length + ')</div>';
        matchedDocs.slice(0, 20).forEach(function (d) {
          var idx = currentItems.length;
          var href = '/tbppm-files/' + encodeRel(d.rel);
          currentItems.push({ label: d.title, href: href, kind: 'doc', external: true });
          html += '<button type="button" class="tdl-qf-row" data-idx="' + idx + '" role="option">' +
            '<span class="tdl-qf-tag is-ext">' + escHtml(d.ext) + '</span>' +
            '<span class="tdl-qf-title">' + escHtml(d.title) + '</span>' +
            '<span class="tdl-qf-sub">' + formatSize(d.sizeKb) + '</span>' +
          '</button>';
        });
      }

      if (!currentItems.length) {
        html = '<div class="tdl-qf-empty">No matches for &ldquo;' + escHtml(raw) + '&rdquo;.</div>';
      }

      countEl.textContent =
        matchedFolders.length + (matchedFolders.length === 1 ? ' collection, ' : ' collections, ') +
        matchedSubs.length + (matchedSubs.length === 1 ? ' subfolder, ' : ' subfolders, ') +
        matchedDocs.length + (matchedDocs.length === 1 ? ' document' : ' documents');
    }

    listEl.innerHTML = html;
    listEl.querySelectorAll('.tdl-qf-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        if (currentItems[idx]) openItem(currentItems[idx]);
      });
    });
  }

  function openModal(trigger) {
    lastTrigger = trigger || document.activeElement;
    ensureModal();
    overlay.hidden = false;
    document.body.classList.add('tdl-qf-open');
    requestAnimationFrame(function () {
      overlay.classList.add('is-open');
      inputEl.focus();
      inputEl.select();
    });
    ensureData(renderResults);
  }

  function closeModal() {
    if (!overlay || overlay.hidden) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('tdl-qf-open');
    setTimeout(function () {
      if (overlay) overlay.hidden = true;
      if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
    }, 180);
  }

  // Bind triggers & global shortcuts
  document.addEventListener('click', function (e) {
    var trig = e.target.closest('[data-tdl-open-search]');
    if (trig) {
      e.preventDefault();
      openModal(trig);
    }
  });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (overlay && !overlay.hidden) closeModal();
      else openModal();
    } else if (e.key === '/' && !typing && (!overlay || overlay.hidden)) {
      e.preventDefault();
      openModal();
    } else if (e.key === 'Escape' && overlay && !overlay.hidden) {
      e.preventDefault();
      closeModal();
    }
  });

  // Track PDF document opens automatically across all TBPPM pages
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="/tbppm-files/"]');
    if (!a) return;
    var row = a.closest('.tbppm-doc-row');
    var titleEl = row ? row.querySelector('.tbppm-doc-title') : null;
    var label = titleEl ? titleEl.textContent.trim() : a.textContent.trim();
    if (label) addRecent({ label: label, href: a.getAttribute('href'), kind: 'doc' });
  });
})();
