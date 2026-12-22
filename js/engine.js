/* DigiLit — app shell and assessment runner. */
(function (D) {
  'use strict';

  var el = D.el, clear = D.clear;

  var App = D.app = {
    view: 'home',
    moduleId: null,
    session: null,
    learner: D.store.get('learner', { name: '', admno: '', classGroup: '' })
  };

  function root() { return document.getElementById('app'); }

  /* ---------------- the rest of the app ----------------
     Loaded in the background once the first screen is up. A new bank file or
     simulator goes in this list, and in LATER in trainer/trainer.js. */
  var REST = ['css/simulators.css', 'css/results.css',
    'js/vfs.js', 'js/sim-os.js', 'js/sim-browser.js', 'js/sim-mail.js', 'js/sim-office.js', 'js/simkit.js', 'js/items.js',
    /* LO1 */ 'banks/bcs.js', 'banks/win10.js', 'banks/win11.js', 'banks/connect.js',
    /* LO2 */ 'banks/word.js', 'banks/excel.js', 'banks/ppt.js',
    /* LO3 */ 'banks/datainfo.js', 'banks/net.js', 'banks/infolit.js',
    /* LO4 */ 'banks/email.js', 'banks/collab.js', 'banks/clouddocs.js', 'banks/social.js', 'banks/distlearn.js',
    /* LO5 */ 'banks/cyberlaw.js', 'banks/cybersafe.js', 'banks/footprint.js',
    /* LO6 */ 'banks/onlinejobs.js',
    /* LO7 */ 'banks/jobentry.js', 'banks/career.js',
    /* RVNP */ 'banks/payments.js', 'banks/telehealth.js',
    /* qrcode.js: offline QR codes (MIT, Kazuhiko Arase), scanned by the trainer app */
    'js/record.js', 'js/results.js', 'js/qrcode.js'];
  var here = false, coming = null, redrawHome = function () {};
  function loadRest() {
    return coming || (coming = Promise.all(REST.map(D.load)).then(function () { D.custom.wake(); here = true; redrawHome(); }));
  }

  /* ---------------- speech (offline, built into the browser) ---------------- */
  function speak(text) {
    try {
      if (!window.speechSynthesis) return false;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  function stopSpeech() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }

  /* ---------------- shell ---------------- */
  function header() {
    var h = el('header', { class: 'app-head' }, [
      el('button', {
        class: 'brand', type: 'button', onclick: function () { App.go('home'); },
        html: '<span class="brand-mark" aria-hidden="true"></span><span class="brand-text"><b>' +
          D.esc(D.config.productName) + '</b><em>Digital literacy assessments</em></span>'
      }),
      el('div', { class: 'head-right' }, [
        el('span', { class: 'head-org', text: D.config.institution + ' · ' + D.config.department })
      ])
    ]);
    return h;
  }

  App.go = function (view, opts) {
    stopSpeech();
    if (App.session && App.session.inst) { App.session.inst.destroy(); App.session.inst = null; }
    App.view = view;
    opts = opts || {};
    if (opts.moduleId !== undefined) App.moduleId = opts.moduleId;
    App.render();
    window.scrollTo(0, 0);
  };

  App.render = function () {
    var r = root();
    clear(r);
    document.body.classList.remove('has-sim');
    r.appendChild(header());
    var main = el('main', { class: 'app-main' });
    r.appendChild(main);
    if (App.view === 'home') renderHome(main);
    else if (!here) renderWait(main);
    else if (App.view === 'intro') renderIntro(main);
    else if (App.view === 'run') renderRun(main);
    else if (App.view === 'results') D.renderResults(main, App.session);
    else if (App.view === 'certificate') D.renderCertificate(main, App.session);
    else if (App.view === 'records') D.renderRecords(main);
    r.appendChild(el('footer', { class: 'app-foot' }, [
      el('span', { text: 'The simulators are drawn for training. They are not the real products.' }),
      /* home only: following it mid-assessment would lose the attempt */
      App.view === 'home' ? el('a', { class: 'foot-link', href: 'trainer/index.html', text: 'Trainer app' }) : null
    ]));
  };

  /* a module was opened before everything had arrived */
  function renderWait(main) {
    main.appendChild(el('p', { class: 'muted', role: 'status', text: 'Opening…' }));
    loadRest().then(function () { if (App.view !== 'home') App.render(); }, function () {
      clear(main).appendChild(el('p', { text: 'This could not be opened. Check the connection, then try again.' }));
      main.appendChild(el('button', { class: 'dl-btn dl-btn-primary', type: 'button', text: 'Try again', onclick: function () { location.reload(); } }));
    });
  }

  /* ---------------- home ---------------- */
  function renderHome(main) {
    var done = D.store.get('attempts', []);

    function textField(label, key) {
      var inp = el('input', { class: 'dl-input', type: 'text', value: App.learner[key] || '', 'aria-label': label });
      inp.addEventListener('input', function () {
        App.learner[key] = inp.value;
        D.store.set('learner', App.learner);
      });
      return el('label', { class: 'dl-field' }, [el('span', { text: label }), inp]);
    }

    main.appendChild(el('div', { class: 'hero' }, [
      el('h1', { text: 'Choose a module' }),
      el('p', { text: 'You do real tasks in a simulated computer, browser, mailbox or Office app. ' +
        Math.round(D.config.passMark * 100) + '% passes, and you can retake any module.' })
    ]));
    main.appendChild(el('div', { class: 'learner-fields' }, [
      textField('Full name', 'name'),
      textField('Admission no.', 'admno'),
      textField('Class', 'classGroup')
    ]));
    if (done.length) {
      main.appendChild(el('button', { class: 'dl-btn dl-btn-ghost rec-open', type: 'button', text: 'Results on this computer',
        onclick: function () { App.go('records'); } }));
    }

    var list = el('div');
    main.appendChild(list);
    function draw() {
      clear(list);
      D.categories.forEach(function (cat) {
        var mods = D.modules.filter(function (m) { return m.category === cat.id; });
        if (!mods.length) return;
        list.appendChild(el('section', { class: 'cat' }, [
          el('h2', { class: 'sec-title', text: cat.name }),
          el('ul', { class: 'mod-list' }, mods.map(function (m) { return el('li', [moduleRow(m, done)]); }))
        ]));
      });
    }
    draw();
    /* a published module that this version cannot run is dropped once that is known */
    var n = D.modules.length;
    if (!here) redrawHome = function () { if (D.modules.length !== n && list.isConnected) draw(); };
  }

  function moduleRow(m, attempts) {
    var mine = attempts.filter(function (a) { return a.moduleId === m.id; });
    var passed = mine.some(function (a) { return a.passed; });
    var best = mine.reduce(function (acc, a) { return Math.max(acc, a.score); }, -1);
    return el('button', { class: 'mod-card' + (passed ? ' is-passed' : ''), type: 'button',
      onclick: function () { App.go('intro', { moduleId: m.id }); } }, [
      el('span', { class: 'mod-text' }, [
        el('b', { text: m.name }),
        el('small', { text: m.blurb || (m.custom ? (m.author ? 'By ' + m.author : 'By your trainer') : '') })
      ]),
      best >= 0 ? el('span', { class: 'mod-score' + (passed ? ' is-pass' : ''), text: (passed ? 'Passed ' : '') + Math.round(best * 100) + '%' }) : null
    ]);
  }

  /* ---------------- module intro ---------------- */
  function renderIntro(main) {
    var m = D.modulesById[App.moduleId];
    if (!m) return App.go('home');
    main.appendChild(el('button', { class: 'backlink', type: 'button', text: '‹ All modules',
      onclick: function () { App.go('home'); } }));
    main.appendChild(el('div', { class: 'hero' }, [
      el('h1', { text: m.name }),
      m.blurb ? el('p', { text: m.blurb }) : null
    ]));
    var start = el('div', { class: 'start-row' });
    main.appendChild(start);
    main.appendChild(el('section', { class: 'checks' }, [
      el('h2', { class: 'sec-title', text: 'What this module checks' }),
      el('ol', { class: 'std-list' }, m.standards.map(function (s) {
        var n = m.items.filter(function (it) { return it.skills.indexOf(s.id) !== -1; }).length;
        return el('li', { class: n ? '' : 'is-unassessed' }, [
          el('span', { text: s.text }),
          el('em', { text: n ? n + (n === 1 ? ' task' : ' tasks') : 'no task yet' })
        ]);
      }))
    ]));
    start.appendChild(el('button', { class: 'dl-btn dl-btn-primary dl-btn-lg', type: 'button', text: 'Start assessment',
      onclick: function () { startSession(m); } }));
    start.appendChild(el('span', { class: 'muted', text: m.items.length + (m.items.length === 1 ? ' task' : ' tasks') +
      (m.custom ? ' · ' + m.items.reduce(function (n, it) { return n + D.marksFor(it); }, 0) + ' marks' : '') +
      ' · ' + Math.round(D.passMark(m) * 100) + '% to pass · no time limit' }));
  }

  /* ---------------- session ---------------- */
  function startSession(m) {
    App.session = {
      moduleId: m.id,
      module: m,
      items: m.shuffle ? D.shuffle(m.items.slice()) : m.items.slice(),
      idx: 0,
      answers: {},
      earned: {},          /* marks per task */
      inst: null,
      startedAt: new Date(),
      learner: Object.assign({}, App.learner)
    };
    App.go('run');
  }

  function finalizeCurrent() {
    var s = App.session;
    if (!s) return;
    var item = s.items[s.idx];
    if (!item) return;
    var type = D.itemTypes[item.type];
    if (!type) return;
    var ans = s.answers[item.id];
    s.earned[item.id] = D.markItem(item, ans, s.inst);
    if (s.inst) {
      /* keep a snapshot of what the simulator ended up looking like */
      s.answers[item.id] = { sim: true, events: (s.inst.state.events || []).length };
      s.inst.destroy();
      s.inst = null;
    }
  }

  function renderRun(main) {
    var s = App.session;
    if (!s) return App.go('home');
    var item = s.items[s.idx];
    var type = D.itemTypes[item.type];
    var n = s.items.length;

    var api = {
      setAnswer: function (v) { s.answers[item.id] = v; },
      getAnswer: function () { return s.answers[item.id]; },
      attach: function (inst) { s.inst = inst; }
    };

    /* One dot per task so a learner can see at a glance what is answered,
       what was skipped, and jump straight to any of them. */
    var dots = el('div', { class: 'qdots', role: 'list', 'aria-label': 'All tasks in this assessment' },
      s.items.map(function (it, i) {
        var answered = s.answers[it.id] != null;
        var state = i === s.idx ? 'is-current'
          : answered ? 'is-done'
          : i < s.idx ? 'is-skip' : '';
        var label = 'Task ' + (i + 1) + (i === s.idx ? ' (current)'
          : answered ? ' — answered' : i < s.idx ? ' — skipped' : '');
        return el('button', {
          class: 'qdot ' + state, type: 'button', role: 'listitem',
          title: label, 'aria-label': label, 'aria-current': i === s.idx ? 'true' : null,
          onclick: function () { if (i !== s.idx) { finalizeCurrent(); s.idx = i; App.go('run'); } }
        });
      }));

    main.appendChild(el('div', { class: 'run-top' }, [
      el('div', { class: 'run-meta' }, [
        el('span', { class: 'run-mod', text: s.module.name }),
        el('span', { class: 'run-count', text: 'Task ' + (s.idx + 1) + ' of ' + n +
          (s.module.custom ? ' · ' + D.marksFor(item) + (D.marksFor(item) === 1 ? ' mark' : ' marks') : '') })
      ]),
      dots
    ]));

    var promptRow = el('div', { class: 'prompt-row' }, [
      el('p', { class: 'prompt', text: item.prompt }),
      el('button', {
        class: 'dl-btn dl-btn-ghost speak-btn', type: 'button', title: 'Read the task aloud',
        text: 'Read aloud',
        onclick: function () { if (!speak(item.prompt)) alert('Read-aloud is not available in this browser.'); }
      })
    ]);
    main.appendChild(promptRow);
    if (item.note) main.appendChild(el('p', { class: 'item-note', text: item.note }));

    var body = el('div', { class: 'item-body item-' + item.type });
    main.appendChild(body);
    if (item.type === 'sim') document.body.classList.add('has-sim');
    type.render(body, item, api);
    if (item.credit) main.appendChild(el('p', { class: 'item-credit', text: item.credit }));

    var navRow = el('div', { class: 'run-nav' }, [
      el('button', {
        class: 'dl-btn dl-btn-ghost', type: 'button', text: '‹ Previous', disabled: s.idx === 0,
        onclick: function () { finalizeCurrent(); s.idx--; App.go('run'); }
      }),
      s.idx === n - 1 ? null : el('button', {
        class: 'dl-btn dl-btn-ghost', type: 'button', text: 'Skip',
        onclick: function () { finalizeCurrent(); advance(); }
      }),
      el('button', {
        class: 'dl-btn dl-btn-primary', type: 'button',
        text: s.idx === n - 1 ? 'Finish and see results' : 'Next ›',
        onclick: function () { finalizeCurrent(); advance(); }
      })
    ]);
    main.appendChild(navRow);
    main.appendChild(el('button', { class: 'quitlink', type: 'button', text: 'Abandon this attempt',
      onclick: function () {
        if (confirm('Abandon this attempt? Nothing will be recorded.')) { App.session = null; App.go('home'); }
      } }));

    if (item.type === 'sim') {
      main.appendChild(el('p', { class: 'sim-footnote', text:
        'Do the task in the window above using whichever route you prefer — toolbar, right-click menu or keyboard. Only the result is marked.' }));
    }
  }

  function advance() {
    var s = App.session;
    if (s.idx < s.items.length - 1) { s.idx++; App.go('run'); }
    else {
      /* Review gate: don't let a learner finish while tasks sit unanswered
         without being told — those would be marked wrong. */
      var un = s.items.filter(function (it) { return s.answers[it.id] == null; });
      if (un.length) {
        var msg = un.length + (un.length === 1 ? ' task has' : ' tasks have') +
          ' no answer recorded and would be marked wrong.\n\n' +
          'Click Cancel to go back and finish them, or OK to submit as is.';
        if (!confirm(msg)) { s.idx = s.items.indexOf(un[0]); App.go('run'); return; }
      }
      D.finishSession(s); App.go('results');
    }
  }

  D.speak = speak;
  D.stopSpeech = stopSpeech;

  App.render();
  /* let the first screen appear before anything else is fetched */
  window.addEventListener('load', function () {
    setTimeout(function () { loadRest().catch(function (e) { console.error('DigiLit:', e.message); }); }, 50);
  });

})(window.DIGILIT);
