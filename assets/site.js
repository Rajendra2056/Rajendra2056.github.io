/* R-Verse shared script: menu, theme, footer year, and live data on the home page. */
(function () {
  var root = document.documentElement;
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    store('rv-theme', next);
  });

  var menuBtn = document.getElementById('menuBtn');
  var nav = document.getElementById('nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); } });
  }

  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();

  /* Home page: show real counts and the newest notes from data/notes.json */
  var recent = document.getElementById('recent');
  if (recent) {
    fetch('data/notes.json').then(function (r) { return r.json(); }).then(function (notes) {
      [7, 8, 9, 10].forEach(function (c) {
        var el = document.querySelector('[data-class-count="' + c + '"]');
        if (el) { var n = notes.filter(function (x) { return x.cls === c; }).length; el.textContent = n + (n === 1 ? ' note' : ' notes'); }
      });
      var latest = notes.slice().sort(function (a, b) { return b.added.localeCompare(a.added) || a.title.localeCompare(b.title); }).slice(0, 6);
      recent.innerHTML = latest.map(function (n) {
        var d = new Date(n.added + 'T00:00:00');
        var when = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
        return '<li><a class="row" href="pdfs.html?class=' + n.cls + '&subject=' + n.subject + '"><span><span class="t">' + esc(n.title) + '</span><span class="d">Class ' + n.cls + ' ' + n.subject + ' · ' + esc(n.kind.toLowerCase()) + '</span></span><span class="badge">' + when + '</span></a></li>';
      }).join('');
    }).catch(function () { /* keep the pre-rendered list */ });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
})();
