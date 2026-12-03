/* KNCV TB Plus — Publications Inline YouTube Video Module
   Add any YouTube link (youtube.com/watch?v=..., youtu.be/..., or embed URL)
   either here by publication ID (e.g. "2026-01") OR directly on a card's
   data-youtube-url attribute. Cards with a link render the video thumbnail
   and play inline on the page without navigating to YouTube. */
window.KNCV_PUBLICATION_VIDEOS = window.KNCV_PUBLICATION_VIDEOS || {
  // Example:
  // "2026-01": "https://www.youtube.com/watch?v=VIDEO_ID",
};

(function () {
  function extractYouTubeId(url) {
    if (!url) return '';
    var s = String(url).trim();
    var m =
      s.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube-nocookie\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/) ||
      s.match(/[?&]v=([A-Za-z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  var cards = Array.prototype.slice.call(document.querySelectorAll('.py-card[data-pub-id]'));
  cards.forEach(function (card) {
    var pubId = card.getAttribute('data-pub-id') || '';
    var url = (card.getAttribute('data-youtube-url') || '').trim() ||
      (window.KNCV_PUBLICATION_VIDEOS && window.KNCV_PUBLICATION_VIDEOS[pubId]) || '';
    var videoId = extractYouTubeId(url);
    var box = card.querySelector('.py-video-box');
    if (!box || !videoId) return;

    var titleEl = card.querySelector('.py-card-title');
    var title = titleEl ? titleEl.textContent.trim() : 'Publication video';
    var thumbUrl = 'https://i.ytimg.com/vi/' + videoId + '/hqdefault.jpg';
    var embedUrl = 'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&rel=0';

    box.classList.add('has-video');
    box.innerHTML =
      '<img class="py-video-thumb" src="' + thumbUrl + '" alt="' + title.replace(/"/g, '&quot;') + '" loading="lazy">' +
      '<button type="button" class="py-video-play" aria-label="Play video: ' + title.replace(/"/g, '&quot;') + '">' +
        '<span class="py-play-ring"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="margin-left:2px"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>' +
        '<span class="py-play-caption">Play Video</span>' +
      '</button>';

    var btn = box.querySelector('.py-video-play');
    if (btn) {
      btn.addEventListener('click', function () {
        box.classList.add('is-playing');
        box.innerHTML =
          '<iframe src="' + embedUrl + '" title="' + title.replace(/"/g, '&quot;') + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
      });
    }
  });
})();
