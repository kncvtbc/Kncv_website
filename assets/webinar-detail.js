/* KNCV TB Plus — Individual Webinar Detail Interactive Enhancements
   Lightweight vanilla JS: reading progress bar, auto-TOC from real headings,
   scroll-spy, click-to-play video stage, and copy-link button. */
(function () {
  /* 1. Reading Progress Bar */
  var bar = document.getElementById('wd-progress-bar');
  if (bar) {
    var updateProgress = function () {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - window.innerHeight;
      var pct = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      bar.style.width = pct.toFixed(1) + '%';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  /* 2. Auto Table of Contents from real article headings */
  var article = document.querySelector('.webinar-article-body');
  var tocCard = document.getElementById('wd-toc-card');
  var tocList = document.getElementById('wd-toc-list');
  var jumpBar = document.getElementById('wd-jumpbar');
  var jumpInner = document.getElementById('wd-jumpbar-inner');

  if (article && (tocList || jumpInner)) {
    var headings = Array.prototype.slice.call(article.querySelectorAll('h2, h3')).filter(function (h) {
      return (h.textContent || '').trim().length > 0;
    });

    if (headings.length >= 2) {
      var usedIds = {};
      var navLinks = [];

      headings.forEach(function (h, idx) {
        var text = h.textContent.trim();
        var slug = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('section-' + (idx + 1));
        if (usedIds[slug]) slug += '-' + (idx + 1);
        usedIds[slug] = true;
        if (!h.id) h.id = slug;

        if (tocList) {
          var li = document.createElement('li');
          if (h.tagName === 'H3') li.className = 'wd-toc-sub';
          var a = document.createElement('a');
          a.href = '#' + h.id;
          a.textContent = text;
          li.appendChild(a);
          tocList.appendChild(li);
          navLinks.push({ id: h.id, el: a });
        }

        if (jumpInner && h.tagName === 'H2') {
          var ja = document.createElement('a');
          ja.href = '#' + h.id;
          ja.textContent = text;
          jumpInner.appendChild(ja);
          navLinks.push({ id: h.id, el: ja });
        }
      });

      if (tocCard && tocList && tocList.children.length > 0) tocCard.hidden = false;
      if (jumpBar && jumpInner && jumpInner.children.length >= 2) jumpBar.hidden = false;

      if ('IntersectionObserver' in window && navLinks.length) {
        var setActive = function (id) {
          navLinks.forEach(function (item) {
            item.el.classList.toggle('is-active', item.id === id);
          });
        };
        var observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) setActive(entry.target.id);
          });
        }, { rootMargin: '-90px 0px -65% 0px', threshold: 0 });
        headings.forEach(function (h) { observer.observe(h); });
      }
    }
  }

  /* 3. Interactive Click-to-Play Video Stage */
  var triggers = Array.prototype.slice.call(document.querySelectorAll('.wd-video-trigger[data-embed-url]'));
  triggers.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var embedUrl = btn.getAttribute('data-embed-url');
      var title = btn.getAttribute('data-embed-title') || 'Webinar recording';
      var stage = btn.closest('.wd-video-stage');
      if (!embedUrl || !stage) return;
      var iframe = document.createElement('iframe');
      iframe.src = embedUrl;
      iframe.title = title;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      stage.innerHTML = '';
      stage.appendChild(iframe);
    });
  });

  /* 4. Copy Link Button */
  var copyBtns = Array.prototype.slice.call(document.querySelectorAll('.wd-copy-link'));
  copyBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var url = window.location.href;
      var label = btn.querySelector('.wd-copy-label');
      var orig = label ? label.textContent : 'Copy link';
      var done = function () {
        if (label) label.textContent = 'Link copied';
        setTimeout(function () { if (label) label.textContent = orig; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(done);
      } else {
        done();
      }
    });
  });
})();
