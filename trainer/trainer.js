/* DigiLit trainer app: scan result codes, keep every attempt, show milestones.
   The only thing stored is the list of attempts. Students, progress and
   milestones are always worked out from it, so they can never disagree. */
(function (D) {
  'use strict';

  var el = D.el, R = D.record;
  var KEY = 'digilit.trainer';

  /* ---------------- storage ---------------- */

  function load() {
    var list = [];
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) list = JSON.parse(raw).attempts;
    } catch (e) {}
    nameStrangers(list);
    return list;
  }

  /* A result can come from a trainer's module that is not on this site: one used
     only on the lab computers, say. Such results carry enough to stand in for it. */
  function nameStrangers(list) {
    var seen = {};
    list.forEach(function (a) {
      var mod = D.modulesById[a.moduleId];
      if (!a.custom || (mod && !mod.stub)) return;
      var s = seen[a.moduleId] = seen[a.moduleId] || { skills: {} };
      s.custom = a.custom;
      a.skills.forEach(function (k) { s.skills[k.id.slice(a.moduleId.length + 1)] = true; });
    });
    Object.keys(seen).forEach(function (id) {
      var c = seen[id].custom, mine = D.create.find(id), texts = {};
      ((mine && mine.skills) || []).forEach(function (k) { texts[k.n] = k.text; });
      D.custom.register({ id: id, name: c.name, pass: c.pass, category: c.category, counts: c.counts,
        skills: Object.keys(seen[id].skills).map(function (n) { return { n: n, text: texts[n] || 'Skill ' + n }; }) }, true);
    });
  }

  /* Unlike the trainee app, losing a write here must never be silent. */
  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, attempts: list })); return true; }
    catch (e) {
      alert('This device could not save the results: its browser storage is full or blocked. Back up from the Records tab before scanning any more.');
      return false;
    }
  }

  /* -> { added: [...], known: n } or null if the device refused to save */
  function addAttempts(list) {
    var all = load(), have = {}, added = [];
    all.forEach(function (a) { have[a.id] = true; });
    list.forEach(function (a) {
      if (have[a.id]) return;
      have[a.id] = true;
      a.scannedAt = D.timeStamp();
      added.push(a);
    });
    if (added.length && !save(all.concat(added))) return null;
    return { added: added, known: list.length - added.length };
  }

  function removeAttempt(id) {
    return save(load().filter(function (a) { return a.id !== id; }));
  }

  /* ---------------- students, progress, milestones ---------------- */

  function students() {
    var by = {};
    load().forEach(function (a) {
      var k = R.studentKey(a.learner);
      (by[k] = by[k] || { key: k, attempts: [] }).attempts.push(a);
    });
    return Object.keys(by).map(function (k) {
      var st = by[k];
      st.attempts.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
      st.attempts.forEach(function (a) {            /* latest non-empty details win */
        ['name', 'admno', 'classGroup'].forEach(function (f) { if (a.learner[f]) st[f] = a.learner[f]; });
      });
      return st;
    }).sort(function (a, b) { return label(a).localeCompare(label(b)); });
  }

  function label(st) { return st.name || st.admno; }

  /* What has to be passed: a list of groups, any one module in a group will do.
     Nearly every group is a single module; Windows 10 and 11 share one. */
  function needs(mods) {
    var by = {};
    mods.forEach(function (m) { var k = m.either || m.id; (by[k] = by[k] || []).push(m); });
    return Object.keys(by).map(function (k) { return by[k]; });
  }
  /* worked out afresh each time: trainers' modules can join the unit */
  function unit() { return needs(D.modules.filter(function (m) { return m.mirrors; })); }
  function modulesOf(catId) { return D.modules.filter(function (m) { return m.category === catId; }); }
  function inUnit(cat) { return modulesOf(cat.id).some(function (m) { return m.mirrors; }); }
  function required(cat) { return needs(modulesOf(cat.id).filter(function (m) { return m.mirrors || !inUnit(cat); })); }
  var OUTCOMES = D.categories.filter(inUnit);

  /* A module is passed once any attempt passes it. A skill is shown once any
     attempt got all its tasks right. A learning outcome is achieved once every
     module under it is passed, where either Windows module will do. */
  function progress(st) {
    var p = { best: {}, tries: {}, skills: {}, milestones: [], unit: unit() };
    function passed(m) { return !!p.best[m.id] && p.best[m.id].passed; }
    p.passed = passed;
    function met(group) { return group.some(passed); }
    p.met = met;
    p.achieved = function (cat) { return required(cat).every(met); };
    function big(at, text) {        /* reached once, even if a spare module is passed later */
      if (!p.milestones.some(function (m) { return m.text === text; })) p.milestones.push({ at: at, big: true, text: text });
    }

    st.attempts.forEach(function (a) {
      var mod = D.modulesById[a.moduleId];
      if (!mod) return;
      var before = p.best[mod.id], had = passed(mod);
      p.tries[mod.id] = (p.tries[mod.id] || 0) + 1;
      if (!before || a.score > before.score) p.best[mod.id] = a;
      a.skills.forEach(function (k) {
        if (p.skills[k.id] !== 'mastered') p.skills[k.id] = k.correct === k.total ? 'mastered' : 'practice';
      });
      if (had || !a.passed) return;
      p.milestones.push({ at: a.at, text: 'Passed ' + mod.name + ' with ' + pct(a) });
      var cat = D.categories.filter(function (c) { return c.id === mod.category; })[0];
      if (inUnit(cat) && p.achieved(cat)) big(a.at, 'Achieved ' + cat.name);
      if (mod.mirrors && p.unit.every(met)) big(a.at, 'Completed the whole unit');
    });
    p.unitPassed = p.unit.filter(met).length;
    p.outcomes = OUTCOMES.filter(p.achieved).length;
    return p;
  }

  function pct(a) { return Math.round(a.score * 100) + '%'; }

  /* ---------------- Create, loaded when it is first opened ---------------- */

  var CREATE = ['create', 'module', 'make', 'task', 'try', 'publish', 'resources'];
  /* in the order they must run; sw.js keeps the same files for offline use */
  var LATER = ['../css/simulators.css',
    '../js/vfs.js', '../js/sim-os.js', '../js/sim-browser.js', '../js/sim-mail.js', '../js/sim-office.js',
    '../js/simkit.js', '../js/items.js', '../banks/bcs.js', '../banks/win10.js', '../banks/win11.js', '../banks/connect.js',
    '../banks/word.js', '../banks/excel.js', '../banks/ppt.js', '../banks/datainfo.js', '../banks/net.js',
    '../banks/infolit.js', '../banks/email.js', '../banks/collab.js', '../banks/clouddocs.js', '../banks/social.js',
    '../banks/distlearn.js', '../banks/cyberlaw.js', '../banks/cybersafe.js', '../banks/footprint.js',
    '../banks/onlinejobs.js', '../banks/jobentry.js', '../banks/career.js', '../banks/payments.js',
    '../banks/telehealth.js', 'resources/library.js', 'extra.js', 'tutorials.js', 'bank.js', 'create.js'];

  D.create = { views: null, leave: function () {}, find: function (id) {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('digilit.modules')).modules; } catch (e) {}
    return list.concat(D.custom.published).filter(function (m) { return m.id === id; })[0] || null;
  } };

  var coming = null, reader = null;
  function loadCreate() { return coming || (coming = Promise.all(LATER.map(D.load))); }

  /* Fetch, but do not run, the Create files once the first screen has settled, so
     that opening Create does not wait for the network. */
  function readyCreate() {
    if (coming) return;
    LATER.forEach(function (f) { document.head.appendChild(el('link', { rel: 'prefetch', href: f })); });
  }

  /* the code reader is the largest file here, and only Scan needs it */
  function loadReader() {
    return reader || (reader = D.load('../js/jsqr.js').catch(function (e) { reader = null; throw e; }));
  }

  function viewCreate(main, r) {
    if (D.create.views) return D.create.views[r.view](main, r.arg);
    main.appendChild(el('p', { class: 'muted', role: 'status', text: 'Opening…' }));
    loadCreate().then(function () { if (CREATE.indexOf(route().view) !== -1) render(); }, function () {
      D.clear(main).appendChild(el('p', { text: 'Create could not be opened. Check the internet connection, then try again.' }));
      main.appendChild(btn('Try again', function () { location.reload(); }, true));
    });
  }

  /* ---------------- shell ---------------- */

  var stopCamera = function () {};
  var filter = { q: '', cls: '' };

  function route() {
    var h = location.hash.slice(1);
    var i = h.indexOf('/');
    return i === -1 ? { view: h || 'scan' } : { view: h.slice(0, i), arg: decodeURIComponent(h.slice(i + 1)) };
  }
  function studentHref(key) { return '#student/' + encodeURIComponent(key); }

  function render() {
    stopCamera();
    D.create.leave();
    var r = route();
    var app = D.clear(document.getElementById('app'));
    app.appendChild(el('header', { class: 'app-head no-print' }, [
      el('a', { class: 'brand', href: '#scan',
        html: '<span class="brand-mark" aria-hidden="true"></span><span class="brand-text"><b>DigiLit Trainer</b><em>Results and milestones</em></span>' }),
      el('nav', { class: 'tr-tabs', 'aria-label': 'Sections' }, [['scan', 'Scan'], ['students', 'Students'], ['records', 'Records'], ['create', 'Create']].map(function (t) {
        var on = r.view === t[0] || (r.view === 'student' && t[0] === 'students') || (t[0] === 'create' && CREATE.indexOf(r.view) !== -1);
        return el('a', { href: '#' + t[0], text: t[1], 'aria-current': on ? 'page' : null });
      }))
    ]));
    var main = el('main', { class: 'app-main tr-main' });
    app.appendChild(main);
    if (r.view === 'students') viewStudents(main);
    else if (r.view === 'student') viewStudent(main, r.arg);
    else if (r.view === 'records') viewRecords(main);
    else if (CREATE.indexOf(r.view) !== -1) viewCreate(main, r);
    else viewScan(main);
  }

  function btn(text, onclick, primary) {
    return el('button', { class: 'dl-btn ' + (primary ? 'dl-btn-primary' : 'dl-btn-ghost'), type: 'button', text: text, onclick: onclick });
  }

  function filePicker(text, attrs, onFiles) {
    var input = el('input', Object.assign({ type: 'file', class: 'tr-file' }, attrs));
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files);
      input.value = '';
      if (files.length) onFiles(files);
    });
    return el('label', { class: 'dl-btn dl-btn-ghost tr-pick' }, [text, input]);
  }

  /* ---------------- scan ---------------- */

  function readCode(source, w, h, sx, sy, side) {
    /* side: crop a centred square (camera); otherwise the whole picture */
    var sw = side || w, sh = side || h;
    var scale = Math.min(1, (side ? 800 : 1600) / Math.max(sw, sh));
    var c = readCode.canvas || (readCode.canvas = document.createElement('canvas'));
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    var g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(source, sx || 0, sy || 0, sw, sh, 0, 0, c.width, c.height);
    var img = g.getImageData(0, 0, c.width, c.height);
    var hit = window.jsQR && jsQR(img.data, c.width, c.height, { inversionAttempts: side ? 'dontInvert' : 'attemptBoth' });
    return hit && hit.data;
  }

  function viewScan(main) {
    var video = el('video', { playsinline: 'playsinline', muted: 'muted', 'aria-label': 'Camera view' });
    video.muted = true;
    var msg = el('p', { class: 'tr-cam-msg', text: 'Starting the camera…' });
    var frame = el('div', { class: 'tr-cam' }, [video, msg]);
    var out = el('div', { 'aria-live': 'polite' });
    var last = '', lastSeen = 0;
    var NO_READER = 'The code reader could not be loaded. Check the internet connection, then reload this page.';
    loadReader().catch(function () { problem(NO_READER); });

    main.appendChild(el('h1', { class: 'tr-h1', text: 'Scan a result' }));
    main.appendChild(el('div', { class: 'tr-scan' }, [
      el('div', [
        frame,
        filePicker('Read a photo of a code instead', { accept: 'image/*' }, function (files) { readPhoto(files[0]); })
      ]),
      out
    ]));
    hint();

    function hint() {
      out.appendChild(el('section', { class: 'card' }, [
        el('h2', { text: 'How it works' }),
        el('p', { text: 'When a trainee finishes a module, their results page shows a QR code. Point the camera at it. The result is saved here straight away, and you can move on to the next trainee.' }),
        el('p', { class: 'muted', text: 'Results are kept on this device only. Back them up from the Records tab at the end of each session.' })
      ]));
    }

    function readPhoto(file) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        loadReader().then(function () {
          var text = readCode(img, img.naturalWidth, img.naturalHeight);
          if (text) take(text); else problem('No QR code found in that picture. Get closer and keep the whole code in view.');
        }, function () { problem(NO_READER); }).then(function () { URL.revokeObjectURL(url); });
      };
      img.onerror = function () { URL.revokeObjectURL(url); problem('That file could not be opened as a picture.'); };
      img.src = url;
    }

    function problem(text) {
      D.clear(out).appendChild(el('section', { class: 'card tr-bad', role: 'alert' }, [el('h2', { text: 'Not saved' }), el('p', { text: text })]));
    }

    function take(text) {
      var a;
      try { a = R.decode(text); } catch (e) { return problem(e.message); }
      var key = R.studentKey(a.learner);
      var prev = students().filter(function (s) { return s.key === key; })[0];
      var res = addAttempts([a]);
      if (!res) return problem('This device could not store the result.');
      if (res.added.length && navigator.vibrate) navigator.vibrate(80);
      D.clear(out).appendChild(resultCard(a, !!res.added.length, prev));
    }

    function resultCard(a, isNew, prev) {
      var st = students().filter(function (s) { return s.attempts.some(function (x) { return x.id === a.id; }); })[0];
      var p = progress(st);
      var before = prev ? progress(prev).milestones.map(function (m) { return m.text; }) : [];
      var fresh = isNew ? p.milestones.filter(function (m) { return m.big && before.indexOf(m.text) === -1; }) : [];
      var clash = prev && prev.name && a.learner.name && D.norm(prev.name) !== D.norm(a.learner.name);
      function names(state) {
        return a.skills.filter(function (k) { return (k.correct === k.total) === state; }).map(function (k) {
          return el('li', [el('span', { class: 'skill-dot ' + (state ? 'mastered' : 'practice') }),
            el('span', { text: (D.modulesById[a.moduleId].standardsById[k.id] || { text: 'Another skill' }).text }), el('em', { text: k.correct + '/' + k.total })]);
        });
      }
      var weak = names(false), strong = names(true);
      return el('section', { class: 'card tr-hit ' + (a.passed ? 'is-pass' : 'is-work') }, [
        el('p', { class: 'tr-saved', text: isNew ? '✓ Saved' : 'Already saved — nothing added' }),
        el('h2', { text: label(st) }),
        el('p', { class: 'muted', text: who(st) }),
        clash ? el('p', { class: 'tr-warn', text: 'Check this: ' + st.admno + ' was already recorded for ' + prev.name + ', and this code says ' + a.learner.name + '.' }) : null,
        el('p', { class: 'tr-line' }, [el('b', { text: a.moduleName }), ' ' + pct(a) + ' (' + a.got + ' of ' + a.items + (a.custom ? ' marks) · ' : ' tasks) · ') + (a.passed ? 'Passed' : 'Not passed yet')])
      ].concat(fresh.map(function (m) { return el('p', { class: 'tr-star', text: '★ ' + m.text }); }), [
        weak.length ? el('h3', { text: 'Needs practice' }) : null,
        weak.length ? el('ul', { class: 'skill-list' }, weak) : null,
        strong.length ? el('details', [el('summary', { text: 'Skills shown (' + strong.length + ')' }), el('ul', { class: 'skill-list' }, strong)]) : null,
        el('div', { class: 'action-row' }, [
          el('a', { class: 'dl-btn dl-btn-primary', href: studentHref(st.key), text: 'Open student record' }),
          isNew ? btn('Undo', function () {
            if (removeAttempt(a.id)) D.clear(out).appendChild(el('section', { class: 'card' }, [el('p', { text: 'Removed. Scan the code again to put it back.' })]));
          }) : null
        ])
      ]));
    }

    /* camera */
    var stream = null, timer = null, live = true;
    function halt() {
      live = false;
      clearTimeout(timer);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      stream = null;
    }
    stopCamera = halt;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      msg.textContent = 'The camera only works when this page is opened from an https:// address. You can still read a photo of a code, or load result files from the Records tab.';
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then(function (s) {
        if (!live) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        video.srcObject = s;
        return video.play().then(function () { msg.textContent = 'Point at the code'; frame.classList.add('is-live'); tick(); });
      })
      .catch(function (e) {
        if (!live) return;
        msg.textContent = e && e.name === 'NotAllowedError'
          ? 'Camera access is blocked. Allow the camera for this site in your browser settings, then reload.'
          : 'No camera could be started. You can read a photo of a code instead.';
      });

    function tick() {
      if (!live) return;
      var w = video.videoWidth, h = video.videoHeight;
      if (w && h) {
        var side = Math.min(w, h);
        var text = readCode(video, w, h, (w - side) / 2, (h - side) / 2, side);
        if (text) {
          /* a code left in view is handled once, not several times a second */
          if (text !== last || Date.now() - lastSeen > 3000) take(text);
          last = text; lastSeen = Date.now();
        }
      }
      timer = setTimeout(tick, 120);
    }
  }

  function who(st) { return [st.name ? st.admno : '', st.classGroup].filter(Boolean).join(' · ') || 'No admission number'; }

  /* ---------------- students ---------------- */

  function empty(main) {
    main.appendChild(el('section', { class: 'card' }, [
      el('p', { text: 'No results yet. Scan a trainee’s code, or restore a backup from the Records tab.' }),
      el('a', { class: 'dl-btn dl-btn-primary', href: '#scan', text: 'Scan a result' })
    ]));
  }

  function bar(done, total) {
    return el('span', { class: 'tr-bar', 'aria-hidden': 'true' }, [el('i', { style: { width: Math.round(done / total * 100) + '%' } })]);
  }

  function viewStudents(main) {
    var all = students();
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Students' }));
    if (!all.length) return empty(main);

    var classes = {};
    all.forEach(function (s) { if (s.classGroup) classes[D.norm(s.classGroup)] = classes[D.norm(s.classGroup)] || s.classGroup; });
    if (!classes[filter.cls]) filter.cls = '';
    var list = el('div');
    var search = el('input', { class: 'dl-input', type: 'search', placeholder: 'Name or admission number', 'aria-label': 'Search students', value: filter.q });
    search.addEventListener('input', function () { filter.q = search.value; draw(); });
    var pick = el('select', { class: 'dl-select', 'aria-label': 'Class' }, [el('option', { value: '', text: 'All classes' })]
      .concat(Object.keys(classes).sort().map(function (k) { return el('option', { value: k, text: classes[k], selected: k === filter.cls ? 'selected' : null }); })));
    pick.addEventListener('change', function () { filter.cls = pick.value; draw(); });
    main.appendChild(el('div', { class: 'tr-filter' }, [search, pick]));
    main.appendChild(list);
    draw();

    function draw() {
      var q = D.norm(filter.q);
      var shown = all.filter(function (s) {
        return (!filter.cls || D.norm(s.classGroup) === filter.cls) && (!q || D.norm([s.name, s.admno].join(' ')).indexOf(q) !== -1);
      });
      D.clear(list).appendChild(el('p', { class: 'muted', text: shown.length + (shown.length === 1 ? ' student' : ' students') }));
      list.appendChild(el('ul', { class: 'tr-list' }, shown.map(function (s) {
        var p = progress(s);
        return el('li', [el('a', { href: studentHref(s.key) }, [
          el('span', { class: 'tr-who' }, [el('b', { text: label(s) }), el('small', { text: who(s) })]),
          el('span', { class: 'tr-prog' }, [
            el('small', { text: p.unitPassed + ' of ' + p.unit.length + ' modules · ' + p.outcomes + ' of ' + OUTCOMES.length + ' outcomes' }),
            bar(p.unitPassed, p.unit.length)
          ])
        ])]);
      })));
    }
  }

  function viewStudent(main, key) {
    var st = students().filter(function (s) { return s.key === key; })[0];
    main.appendChild(el('a', { class: 'backlink', href: '#students', text: '‹ All students' }));
    if (!st) { main.appendChild(el('p', { text: 'There are no results for this student on this device.' })); return; }
    var p = progress(st);

    main.appendChild(el('h1', { class: 'tr-h1', text: label(st) }));
    main.appendChild(el('p', { class: 'muted', text: who(st) }));
    main.appendChild(el('section', { class: 'card' }, [
      el('p', { class: 'tr-line' }, [
        el('b', { text: p.outcomes + ' of ' + OUTCOMES.length }), ' learning outcomes achieved · ',
        el('b', { text: p.unitPassed + ' of ' + p.unit.length }), ' unit modules passed'
      ]),
      bar(p.unitPassed, p.unit.length)
    ]));

    main.appendChild(el('section', { class: 'card' }, [
      el('h2', { text: 'Milestones' }),
      p.milestones.length
        ? el('ol', { class: 'tr-miles' }, p.milestones.slice().reverse().map(function (m) {
            return el('li', { class: m.big ? 'is-big' : '' }, [el('time', { text: m.at.slice(0, 10) }), el('span', { text: (m.big ? '★ ' : '') + m.text })]);
          }))
        : el('p', { class: 'muted', text: 'No module passed yet.' })
    ]));

    D.categories.forEach(function (cat) {
      var mods = modulesOf(cat.id), groups = required(cat), done = groups.filter(p.met).length;
      if (!mods.length) return;
      var spare = mods.some(function (m) { return m.either; });
      main.appendChild(el('section', { class: 'card tr-lo' }, [
        el('h2', [el('span', { text: cat.name }), el('em', { class: done === groups.length ? 'is-done' : '',
          text: done === groups.length && inUnit(cat) ? 'Achieved' : done + ' of ' + groups.length + ' passed' })]),
        spare ? el('p', { class: 'muted', text: 'Either Windows 10 or Windows 11 counts.' }) : null
      ].concat(mods.map(function (m) {
        var best = p.best[m.id], title = m.name + (m.custom && inUnit(cat) && !m.mirrors ? ' (extra)' : '');
        if (!best) return el('p', { class: 'tr-mod is-none' }, [el('span', { text: title }), el('em', { text: 'Not attempted' })]);
        var n = p.tries[m.id];
        return el('details', { class: 'tr-mod' }, [
          el('summary', [el('span', { text: title }),
            el('em', { class: best.passed ? 'is-done' : '', text: (best.passed ? 'Passed' : 'Not yet') + ' · best ' + pct(best) + ' · ' + n + (n === 1 ? ' attempt' : ' attempts') })]),
          el('ul', { class: 'skill-list' }, m.standards.map(function (s) {
            var state = p.skills[s.id];
            return el('li', [el('span', { class: 'skill-dot ' + (state || '') }), el('span', { text: s.text }),
              el('em', { text: state === 'mastered' ? 'Shown' : state ? 'Needs practice' : 'No result' })]);
          }))
        ]);
      }))));
    });

    main.appendChild(el('section', { class: 'card' }, [
      el('h2', { text: 'Every attempt' }),
      el('div', { class: 'tr-scroll' }, [el('table', { class: 'rec-table' }, [
        el('thead', [el('tr', ['Completed', 'Module', 'Score', 'Result', ''].map(function (h) { return el('th', { text: h }); }))]),
        el('tbody', st.attempts.slice().reverse().map(function (a) {
          return el('tr', [
            el('td', { text: a.at }), el('td', { text: a.moduleName }), el('td', { text: pct(a) }),
            el('td', { class: a.passed ? 'is-pass' : '', text: a.passed ? 'PASS' : 'Not yet' }),
            el('td', { class: 'no-print' }, [btn('Delete', function () {
              if (confirm('Delete ' + label(st) + '’s ' + a.moduleName + ' result from ' + a.at + '?') && removeAttempt(a.id)) render();
            })])
          ]);
        }))
      ])])
    ]));

    main.appendChild(el('details', { class: 'card no-print' }, [
      el('summary', { text: 'Correct this student’s details' }),
      editForm(st)
    ]));
    main.appendChild(el('div', { class: 'action-row no-print' }, [btn('Print this record', function () {
      Array.prototype.forEach.call(main.querySelectorAll('.tr-mod'), function (d) { d.open = true; });
      window.print();
    }, true)]));
  }

  function editForm(st) {
    function field(text, key) {
      return el('label', { class: 'dl-field' }, [el('span', { text: text }), el('input', { class: 'dl-input', name: key, value: st[key] || '', maxlength: '80' })]);
    }
    return el('form', { class: 'qr-who', onsubmit: function (e) {
      e.preventDefault();
      var f = e.target.elements, l = {};
      ['name', 'admno', 'classGroup'].forEach(function (k) { l[k] = f[k].value.trim(); });
      var key = R.studentKey(l);
      if (!key) { alert('Enter a name or an admission number.'); return; }
      var other = key !== st.key && students().filter(function (s) { return s.key === key; })[0];
      if (other && !confirm('That admission number already belongs to ' + label(other) + '. Combine the two records?')) return;
      if (!save(load().map(function (a) {
        if (R.studentKey(a.learner) === st.key) a.learner = Object.assign({}, l);
        return a;
      }))) return;
      if (key === st.key) render(); else location.replace(studentHref(key));
    } }, [
      el('div', { class: 'learner-fields' }, [field('Full name', 'name'), field('Admission no.', 'admno'), field('Class', 'classGroup')]),
      el('button', { class: 'dl-btn dl-btn-primary', type: 'submit', text: 'Save details' })
    ]);
  }

  /* ---------------- records: export, backup, restore ---------------- */

  function progressCsv() {
    var head = ['Admission no', 'Name', 'Class', 'Outcomes achieved', 'Unit modules passed']
      .concat(D.modules.map(function (m) { return m.name + ' (best %)'; }));
    return [head].concat(students().map(function (s) {
      var p = progress(s);
      return [s.admno, s.name, s.classGroup, p.outcomes, p.unitPassed].concat(D.modules.map(function (m) {
        return p.best[m.id] ? Math.round(p.best[m.id].score * 100) : '';
      }));
    })).map(D.csvRow).join('\n');
  }

  function viewRecords(main) {
    var all = load();
    var note = el('p', { class: 'tr-note', role: 'status' });
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Records' }));
    main.appendChild(el('p', { text: all.length + (all.length === 1 ? ' result' : ' results') + ' from ' + students().length + ' students on this device.' }));

    if (all.length) {
      main.appendChild(el('section', { class: 'card' }, [
        el('h2', { text: 'Take results out' }),
        el('p', { class: 'muted', text: 'The marksheet has one row per student with their best score in each module. The full list has one row per attempt. Both open in Excel.' }),
        el('div', { class: 'action-row' }, [
          btn('Marksheet (CSV)', function () { D.download('digilit_marksheet_' + D.stamp() + '.csv', '\ufeff' + progressCsv(), 'text/csv'); }, true),
          btn('Full list (CSV)', function () { D.download('digilit_all_results_' + D.stamp() + '.csv', '\ufeff' + D.attemptsCsv(load()), 'text/csv'); })
        ])
      ]));
    }

    main.appendChild(el('section', { class: 'card' }, [
      el('h2', { text: 'Back up and combine' }),
      el('p', { class: 'muted', text: 'Results live only in this browser. Save a backup after every session: clearing the browser or losing the phone loses everything since the last one. Load a backup on another device to move there, or to combine two trainers’ results. Nothing is counted twice.' }),
      el('div', { class: 'action-row' }, [
        all.length ? btn('Save backup', function () {
          D.shareOrDownload('digilit_backup_' + D.stamp() + '.json',
            JSON.stringify({ app: 'DigiLit trainer', version: 1, savedAt: D.timeStamp(), attempts: load() }), 'application/json', 'DigiLit trainer backup');
        }, true) : null,
        filePicker('Load backup or result files', { accept: '.json,application/json', multiple: 'multiple' }, loadFiles)
      ]),
      note
    ]));

    if (all.length) {
      main.appendChild(el('div', { class: 'action-row' }, [btn('Delete everything on this device', function () {
        if (confirm('Delete all ' + all.length + ' results from this device? Save a backup first if you have not. This cannot be undone.') && save([])) render();
      })]));
    }

    function loadFiles(files) {
      Promise.all(files.map(function (f) { return f.text(); })).then(function (texts) {
        var good = [], bad = 0, wrong = [];
        texts.forEach(function (t, i) {
          var raws;
          try { raws = R.fromFile(JSON.parse(t)); } catch (e) { wrong.push(files[i].name); return; }
          raws.forEach(function (a) { try { good.push(R.clean(a)); } catch (e) { bad++; } });
        });
        var res = addAttempts(good);
        if (!res) return;
        render();
        document.querySelector('.tr-note').textContent = [
          res.added.length + ' added',
          res.known ? res.known + ' already here' : '',
          bad ? bad + ' skipped because they were incomplete' : '',
          wrong.length ? 'not a DigiLit file: ' + wrong.join(', ') : ''
        ].filter(Boolean).join(' · ') + '.';
      });
    }
  }

  /* ---------------- start ---------------- */

  D.trainer = { render: render };
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
  /* phones freeze the camera in the background: stop it, and start afresh on return */
  document.addEventListener('visibilitychange', function () {
    if (route().view !== 'scan') return;
    if (document.hidden) stopCamera(); else render();
  });
  render();
  window.addEventListener('load', function () { setTimeout(readyCreate, 1500); });

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('DigiLit trainer: no offline copy', e); });
  }

})(window.DIGILIT);
