/* Notes library: loads data/notes.json, then search + filter + sort on the page. */
(function () {
  var list = document.getElementById('notes');
  var q = document.getElementById('q');
  var kindSel = document.getElementById('kind');
  var sortSel = document.getElementById('sort');
  var countEl = document.getElementById('count');
  var clearBtn = document.getElementById('clear');
  var state = { q: '', cls: '', subject: '', kind: '', sort: 'new' };
  var all = [];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mb(b) { return b >= 1e6 ? (b / 1e6).toFixed(b >= 1e7 ? 0 : 1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB'; }
  function hl(text, term) {
    var t = esc(text);
    if (!term) return t;
    var parts = term.split(/\s+/).filter(Boolean).map(function (p) { return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if (!parts.length) return t;
    return t.replace(new RegExp('(' + parts.join('|') + ')', 'ig'), '<mark>$1</mark>');
  }
  function haystack(n) { return ('class ' + n.cls + ' grade ' + n.cls + ' ' + n.subject + ' ' + n.kind + ' ' + n.title).toLowerCase(); }

  function fromUrl() {
    var p = new URLSearchParams(location.search);
    state.q = p.get('q') || '';
    state.cls = p.get('class') || '';
    state.subject = p.get('subject') || '';
    state.kind = p.get('kind') || '';
    q.value = state.q;
  }
  function toUrl() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.cls) p.set('class', state.cls);
    if (state.subject) p.set('subject', state.subject);
    if (state.kind) p.set('kind', state.kind);
    var s = p.toString();
    history.replaceState(null, '', s ? '?' + s : location.pathname);
  }

  function matches(n, ignore) {
    if (ignore !== 'cls' && state.cls && String(n.cls) !== state.cls) return false;
    if (ignore !== 'subject' && state.subject && n.subject !== state.subject) return false;
    if (ignore !== 'kind' && state.kind && n.kind !== state.kind) return false;
    if (state.q) {
      var h = haystack(n);
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (h.indexOf(words[i]) === -1) return false;
    }
    return true;
  }

  function render() {
    var rows = all.filter(function (n) { return matches(n); });
    rows.sort(function (a, b) {
      if (state.sort === 'title') return a.title.localeCompare(b.title, undefined, { numeric: true });
      if (state.sort === 'class') return a.cls - b.cls || a.subject.localeCompare(b.subject) || a.title.localeCompare(b.title, undefined, { numeric: true });
      return b.added.localeCompare(a.added) || a.title.localeCompare(b.title, undefined, { numeric: true });
    });

    document.querySelectorAll('[data-filter]').forEach(function (btn) {
      var key = btn.getAttribute('data-filter'), val = btn.getAttribute('data-value');
      var pressed = String(state[key]) === val;
      btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      var n = all.filter(function (x) { return matches(x, key) && (val === '' || String(key === 'cls' ? x.cls : x[key]) === val); }).length;
      var span = btn.querySelector('.n'); if (span) span.textContent = n;
    });

    var active = state.q || state.cls || state.subject || state.kind;
    countEl.textContent = rows.length + (rows.length === 1 ? ' note' : ' notes') + (active ? ' match' + (rows.length === 1 ? 'es' : '') : '');
    clearBtn.hidden = !active;

    if (!rows.length) {
      list.innerHTML = '<li class="empty"><h3>No notes match that</h3><p>Check the spelling, or remove a filter. Try a class number such as “9”, or a word such as “numericals”.</p><button class="btn ghost" type="button" id="empty-clear">Show all notes</button></li>';
      document.getElementById('empty-clear').addEventListener('click', clearAll);
      return;
    }
    list.innerHTML = rows.map(function (n) {
      var isImg = /\.(jpe?g|png)$/i.test(n.file);
      var pages = isImg ? 'Image' : n.pages + (n.pages === 1 ? ' page' : ' pages');
      var d = new Date(n.added + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      var big = n.size > 10e6 ? '<div class="big">Large file (' + mb(n.size) + '). On mobile data it can take a while to open.</div>' : '';
      var href = encodeURI(n.file);
      return '<li class="note"><div><h3>' + hl(n.title, state.q) + '</h3><div class="meta"><span><b>Class ' + n.cls + '</b> ' + n.subject + '</span><span>' + esc(n.kind) + '</span><span>' + pages + ' · ' + mb(n.size) + '</span><span>Added ' + d + '</span></div></div>' +
        '<div class="actions"><a class="btn small" href="' + href + '" target="_blank" rel="noopener">Open</a><a class="btn small ghost" href="' + href + '" download>Download</a></div>' + big + '</li>';
    }).join('');
  }

  function clearAll() { state.q = ''; state.cls = ''; state.subject = ''; state.kind = ''; q.value = ''; kindSel.value = ''; sync(); }
  function sync() { toUrl(); render(); }

  document.querySelectorAll('[data-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () { state[btn.getAttribute('data-filter')] = btn.getAttribute('data-value'); sync(); });
  });
  q.addEventListener('input', function () { state.q = q.value.trim(); sync(); });
  kindSel.addEventListener('change', function () { state.kind = kindSel.value; sync(); });
  sortSel.addEventListener('change', function () { state.sort = sortSel.value; render(); });
  clearBtn.addEventListener('click', clearAll);

  fetch('data/notes.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (data) {
    all = data;
    var kinds = Array.from(new Set(all.map(function (n) { return n.kind; }))).sort();
    kindSel.innerHTML = '<option value="">All types</option>' + kinds.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('');
    fromUrl(); kindSel.value = state.kind;
    render();
  }).catch(function () {
    list.innerHTML = '<li class="empty"><h3>Could not load the notes list</h3><p>Check your internet connection and reload the page.</p></li>';
  });
})();
