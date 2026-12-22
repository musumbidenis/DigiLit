/* DigiLit trainer app: the Create section. Make modules and tasks, try them
   out, and publish them as one file, custom/modules.js, which the trainee app
   loads on the live site and on lab computers alike.

   Work in progress is kept in this browser and saved as you type. */
(function (D) {
  'use strict';

  var el = D.el, C = D.custom, K = D.simkit;
  var KEY = 'digilit.modules';

  /* ---------------- storage ---------------- */

  var store = (function () {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.modules) return s; } catch (e) {}
    return { modules: [], off: {} };          /* off: left out when publishing */
  })();

  var timer = null;
  function flush(now) {
    if (!timer && now !== true) return true;
    clearTimeout(timer); timer = null;
    try { localStorage.setItem(KEY, JSON.stringify(store)); return true; }
    catch (e) {
      alert('This device could not save your work: its browser storage is full or blocked. Large pictures take the most room. Save the module as a file now so you do not lose it.');
      return false;
    }
  }
  function saveSoon() { clearTimeout(timer); timer = setTimeout(function () { flush(); }, 400); }
  window.addEventListener('pagehide', function () { flush(); });

  function touch(m) { m.updated = Date.now(); saveSoon(); }

  function find(id) { return store.modules.filter(function (m) { return m.id === id; })[0] || null; }
  function live(id) { return C.published.filter(function (m) { return m.id === id; })[0] || null; }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  /* Editing a module that is only on the site starts from a copy of it. */
  function mine(id) {
    var m = find(id), site = live(id);
    if (site && (!m || site.updated > m.updated)) {
      store.modules = store.modules.filter(function (x) { return x.id !== id; });
      m = copy(site); store.modules.push(m); saveSoon();
    }
    return m;
  }

  /* Everything there is: the newer of each module's two copies. */
  function all() {
    var out = store.modules.filter(function (m) { var s = live(m.id); return !s || s.updated <= m.updated; });
    return C.published.filter(function (s) { return !out.some(function (m) { return m.id === s.id; }); }).concat(out);
  }

  function newId() { return 'x1' + D.record.newId().slice(0, 7); }

  /* ---------------- small pieces ---------------- */

  function btn(text, onclick, primary, attrs) {
    return el('button', Object.assign({ class: 'dl-btn ' + (primary ? 'dl-btn-primary' : 'dl-btn-ghost'), type: 'button', text: text, onclick: onclick }, attrs));
  }
  function mini(text, label, onclick, disabled) {
    return el('button', { class: 'cr-mini', type: 'button', text: text, 'aria-label': label, title: label, onclick: onclick, disabled: disabled });
  }
  function input(value, onchange, attrs) {
    var n = el('input', Object.assign({ class: 'dl-input', type: 'text', value: value == null ? '' : String(value), maxlength: '300' }, attrs));
    n.addEventListener('input', function () { onchange(n.value); });
    return n;
  }
  function area(value, onchange, attrs) {
    var n = el('textarea', Object.assign({ class: 'dl-input', rows: '3' }, attrs));
    n.value = value || '';
    n.addEventListener('input', function () { onchange(n.value); });
    return n;
  }
  function pick(value, options, onchange, attrs) {
    var n = el('select', Object.assign({ class: 'dl-select' }, attrs), options.map(function (o) {
      return el('option', { value: o[0], text: o[1], selected: String(o[0]) === String(value) ? 'selected' : null });
    }));
    n.addEventListener('change', function () { onchange(n.value); });
    return n;
  }
  function field(label, control, hint) {
    return el('label', { class: 'dl-field cr-field' }, [el('span', { text: label }), control, hint ? el('small', { text: hint }) : null]);
  }
  function marksInput(value, onchange, label) {
    return input(value, function (v) { onchange(v.trim() === '' ? 0 : Number(v)); }, { type: 'number', min: '1', max: '100', step: '1', class: 'dl-input cr-marks', 'aria-label': label || 'Marks' });
  }
  function filePicker(text, attrs, onFiles) {
    var n = el('input', Object.assign({ type: 'file', class: 'tr-file' }, attrs));
    n.addEventListener('change', function () { var f = [].slice.call(n.files); n.value = ''; if (f.length) onFiles(f); });
    return el('label', { class: 'dl-btn dl-btn-ghost tr-pick' }, [text, n]);
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function go(hash) { location.hash = hash; }
  function redraw() { D.trainer.render(); }
  function problemsBox(list) {
    return list.length ? el('div', { class: 'cr-todo' }, [el('b', { text: 'Still to do' }), el('ul', null, list.map(function (t) { return el('li', { text: t }); }))])
      : el('p', { class: 'cr-ready', text: '✓ Ready to use' });
  }
  function total(m) { return m.tasks.reduce(function (n, t) { return n + (C.marksOf(t) || 0); }, 0); }

  function move(list, i, d) { var t = list[i]; list[i] = list[i + d]; list[i + d] = t; }

  function newModule() {
    var m = { id: newId(), name: '', blurb: '', author: (store.modules[0] || {}).author || '', category: 'custom', counts: false, shuffle: true,
      pass: Math.round(D.config.passMark * 100), skills: [], nextSkill: 1, tasks: [], updated: Date.now() };
    store.modules.push(m); saveSoon();
    return m;
  }

  /* ---------------- resources to build tasks from ---------------- */

  function viewResources(main) {
    var L = D.library;
    main.appendChild(el('a', { class: 'backlink', href: '#create', text: '‹ All modules' }));
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Reading and tutorials' }));
    main.appendChild(el('p', { text: 'Free teaching material for each learning outcome, to build your tasks from. A tutorial can become a simulation: follow its steps once and choose the marks. Reading is stored with DigiLit and opens without internet; links under “On the web” need it.' }));

    /* the module a tutorial goes into: a new one unless the trainer has some already */
    function use(row, tut) {
      var mods = all();
      if (!mods.length) return makeFrom(newModule(), tut);
      var to = 'new', box = el('div', { class: 'cr-tool' }, [
        pick(to, [['new', 'A new module']].concat(mods.map(function (m) { return [m.id, m.name || 'Untitled module']; })), function (v) { to = v; }, { 'aria-label': 'Module to put it in' }),
        btn('Go on', function () { makeFrom(to === 'new' ? newModule() : mine(to), tut); }, true)]);
      row.replaceChild(box, row.lastChild);
      box.querySelector('select').focus();
    }
    function tutorials(lo) {
      var mineList = D.tutorials().filter(function (x) { return loOf(x.skill) === lo; });
      return !mineList.length ? null : el('div', [el('h3', { text: 'Tutorials you can turn into a task' }), el('ul', { class: 'cr-reads cr-tuts' }, mineList.map(function (x) {
        var row = el('li', [
          el('details', [el('summary', { text: x.title }), el('ol', x.steps.map(function (st) { return el('li', { text: st }); })), lesson(x)]),
          btn('Make a task from this', function () { use(row, x); }, false, { 'aria-label': 'Make a task from this: ' + x.title })]);
        return row;
      }))]);
    }

    /* the extra modules have no reading of their own, only a tutorial */
    outcomes().map(function (c) {
      return L.outcomes.filter(function (o) { return o.id === c.id; })[0] || { id: c.id, read: [], web: [] };
    }).forEach(function (o) {
      var cat = D.categories.filter(function (c) { return c.id === o.id; })[0];
      function links(list, title) {
        return !list.length ? null : el('div', [el('h3', { text: title }), el('ul', { class: 'cr-reads' }, list.map(function (r) {
          return el('li', [el('a', { href: r.href, target: '_blank', rel: 'noopener', text: r.title }), el('small', { text: r.what + (r.from ? ' From ' + r.from + '.' : '') })]);
        }))]);
      }
      main.appendChild(el('section', { class: 'card' }, [
        el('h2', { text: cat.name }),
        o.gap ? el('p', { class: 'muted', text: o.gap }) : null,
        tutorials(o.id), links(o.read, 'Stored reading'), links(o.web, 'On the web')
      ]));
    });
  }

  /* ---------------- tutorials ---------------- */

  function standard(id) { return D.modulesById[id.split('.')[0]].standardsById[id]; }
  function loOf(id) { return D.modulesById[id.split('.')[0]].category; }
  function lesson(x) {
    /* a module file from elsewhere may carry any address: link only to stored lessons */
    return /^resources\/[\w#.-]+$/.test(x.href || '') ? el('p', { class: 'muted' }, ['Follows a lesson in ', el('a', { href: x.href, target: '_blank', rel: 'noopener', text: x.from }), '.']) : null;
  }
  /* opens the simulation editor with the tutorial's starting point, ready to follow */
  function makeFrom(m, x) {
    if (!m.tasks.length && m.category === 'custom') m.category = loOf(x.skill);
    addTask(m, 'sim', { env: x.env, setup: copy(x.setup), prompt: x.prompt, guide: { title: x.title, from: x.from, href: x.href, steps: x.steps.slice() } }, standard(x.skill).text);
  }

  /* ---------------- list of modules ---------------- */

  function viewList(main) {
    var note = el('p', { class: 'tr-note', role: 'status' });
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Create' }));
    main.appendChild(el('p', { text: 'Say what a module should cover and DigiLit drafts it from the bank. Adjust it, add your own tasks, then publish.' }));

    var list = all();
    main.appendChild(el('div', { class: 'action-row cr-top' }, [
      btn('New module', function () {
        go('module/' + newModule().id);
      }, true),
      btn('Reading and tutorials', function () { go('resources'); }),
      filePicker('Load a module file', { accept: '.json,.js,application/json,text/javascript', multiple: 'multiple' }, function (files) {
        Promise.all(files.map(function (f) { return f.text(); })).then(function (texts) {
          var done = 0, bad = [];
          texts.forEach(function (t, i) { try { done += take(readFile(t)); } catch (e) { bad.push(files[i].name); } });
          redraw();
          document.querySelector('.tr-note').textContent = plural(done, 'module') + ' loaded.' + (bad.length ? ' Not a DigiLit module file: ' + bad.join(', ') + '.' : '');
        });
      })
    ]));
    main.appendChild(note);

    if (!list.length) return;
    main.appendChild(el('ul', { class: 'tr-list cr-list' }, list.map(function (m) {
      var site = live(m.id), probs = C.moduleProblems(m);
      var state = probs.length ? 'Not finished' : !site ? 'Not published' : same(site, m) ? 'Published' : 'Changed since published';
      return el('li', [el('a', { href: '#module/' + m.id }, [
        el('span', { class: 'tr-who' }, [el('b', { text: m.name || 'Untitled module' }),
          el('small', { text: plural(m.tasks.length, 'task') + ' · ' + plural(total(m), 'mark') + (m.author ? ' · ' + m.author : '') })]),
        el('small', { class: 'cr-state' + (state === 'Published' ? ' is-ok' : ''), text: state })
      ])]);
    })));
    main.appendChild(btn('Publish to trainees', function () { go('publish'); }));
  }

  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  /* ---------------- files ---------------- */

  function bundle(mods) { return { app: 'DigiLit modules', version: 1, modules: mods }; }

  function readFile(text) {
    var m = text.match(/loadCustom\(([\s\S]*)\);?\s*$/);
    var data = JSON.parse(m ? m[1] : text);
    if (!data || data.app !== 'DigiLit modules' || !Array.isArray(data.modules)) throw new Error('not a module file');
    data.modules.forEach(function (x) {
      if (!/^x1[a-z0-9]{7}$/.test(x.id) || !Array.isArray(x.tasks) || !Array.isArray(x.skills)) throw new Error('damaged module');
    });
    return data.modules;
  }

  function take(mods) {
    var n = 0;
    mods.forEach(function (m) {
      var had = find(m.id);
      if (had && !same(had, m) && !confirm('You already have “' + (had.name || 'Untitled module') + '”. Replace your copy with the one in the file?')) return;
      store.modules = store.modules.filter(function (x) { return x.id !== m.id; });
      store.modules.push(m); n++;
    });
    flush(true);
    return n;
  }

  function publishText(mods) {
    return '/* DigiLit — modules made by trainers.\n   Written by the trainer app: Create › Publish. Do not edit by hand.\n' +
      '   To publish, replace this file with the one the trainer app gives you. */\n' +
      'window.DIGILIT.loadCustom(' + JSON.stringify(bundle(mods)).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + ');\n';
  }

  function viewPublish(main, id) {
    var list = all(), m = id && find(id), probs = m ? C.moduleProblems(m) : [];
    main.appendChild(el('a', { class: 'backlink', href: m ? '#module/' + id : '#create', text: m ? '‹ Back to editing' : '‹ All modules' }));
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Publish' }));
    if (probs.length) {
      main.appendChild(el('p', { text: '“' + (m.name || 'Untitled module') + '” is not ready yet.' + (live(id) ? ' Trainees keep the version already published.' : '') }));
      main.appendChild(problemsBox(probs));
    }
    /* half-finished changes to a published module must not take it down: the
       published version stays until they are done */
    var ready = list.map(function (x) { return C.moduleProblems(x).length ? live(x.id) : x; }).filter(Boolean);
    if (!ready.length) { if (!probs.length) main.appendChild(el('p', { class: 'muted', text: 'There is no finished module to publish yet.' })); return; }
    main.appendChild(el('p', { text: 'Trainees will see the modules ticked here, and no others.' }));
    main.appendChild(el('ul', { class: 'cr-ticks' }, ready.map(function (x) {
      var c = el('input', { type: 'checkbox', checked: store.off[x.id] ? null : 'checked' });
      c.addEventListener('change', function () { if (c.checked) delete store.off[x.id]; else store.off[x.id] = true; saveSoon(); });
      return el('li', [el('label', [c, el('span', [el('b', { text: x.name }), el('small', { text: plural(x.tasks.length, 'task') + ', ' + plural(total(x), 'mark') + ', pass mark ' + x.pass + '%' })])])]);
    })));
    var how = el('div', { class: 'cr-how', role: 'status' });
    function save(site) {
      latest().then(function (fresh) {
        /* someone may have published since this page was opened: keep their modules */
        var extra = fresh.filter(function (f) { return !list.some(function (x) { return x.id === f.id; }); });
        var chosen = ready.filter(function (x) { return !store.off[x.id]; }).map(function (x) {
          return fresh.filter(function (f) { return f.id === x.id && f.updated > x.updated; })[0] || x;
        }).concat(extra);
        D.download('modules.js', publishText(chosen), 'text/javascript');
        D.clear(how).appendChild(instructions(chosen, extra, site));
        if (site) window.open(uploadPage(), '_blank', 'noopener');
      });
    }
    main.appendChild(el('div', { class: 'cr-ways' }, [
      el('section', [el('h2', { text: 'Live website' }), el('p', { text: 'Saves the file and opens the page on GitHub where you upload it.' }), btn('Save and open GitHub', function () { save(true); }, true)]),
      el('section', [el('h2', { text: 'Lab computers' }), el('p', { text: 'Saves the file for you to copy into the “custom” folder on each computer.' }), btn('Save the file', function () { save(false); })])
    ]));
    main.appendChild(how);
  }

  function uploadPage() { return 'https://github.com/' + D.config.repo + '/upload/main/custom'; }

  function latest() {
    if (location.protocol === 'file:') return Promise.resolve([]);
    return fetch('../custom/modules.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(readFile)
      .catch(function () { return []; });
  }

  function instructions(mods, extra, site) {
    var steps = site ? [
      ['Sign in on ', el('a', { href: uploadPage(), target: '_blank', rel: 'noopener', text: 'the GitHub page' }), ' that opened.'],
      ['Drag modules.js onto it and choose “Commit changes”.'],
      ['Wait a few minutes, then reload DigiLit.']
    ] : [
      ['Copy modules.js into the “custom” folder inside the DigiLit folder, replacing the one there.'],
      ['Reload DigiLit on each computer. Do this for every copy, unless they share one folder.']
    ];
    /* a copy of DigiLit from before the bank would leave such a module out */
    if (!site && mods.some(function (m) { return m.tasks.some(function (t) { return t.type === 'bank'; }); })) {
      steps.unshift(['These modules use ready-made simulations, so each computer needs an up-to-date copy of the DigiLit folder.']);
    }
    return el('div', [
      el('p', { class: 'cr-ready', text: '✓ modules.js saved to your downloads, with ' + plural(mods.length, 'module') + ' in it.' }),
      extra.length ? el('p', { text: 'It also includes ' + extra.map(function (m) { return '“' + m.name + '”'; }).join(', ') + ', published by someone else since you opened this page.' }) : null,
      el('ol', { class: 'cr-steps' }, steps.map(function (s) { return el('li', s); })),
      el('p', { class: 'muted', text: 'The file must be called exactly modules.js. If your computer named it “modules (1).js”, rename it first.' })
    ]);
  }

  /* ---------------- one module: the test, and what goes into it ---------------- */

  function missing(main) {
    main.appendChild(el('p', { text: 'That is not on this device any more.' }));
    main.appendChild(el('a', { class: 'backlink', href: '#create', text: '‹ All modules' }));
  }

  function short(cat) { return cat.id === 'rvnp-ext' ? 'Extra' : cat.name.split(' · ')[0]; }
  function outcomes() { return D.categories.filter(function (c) { return c.id !== 'custom'; }); }
  function loName(id) { var c = outcomes().filter(function (x) { return x.id === id; })[0]; return c ? short(c) : ''; }

  function toggle(text, on, onclick, label) {
    return el('button', { class: 'cr-chip', type: 'button', 'aria-pressed': on ? 'true' : 'false', text: text, title: label, 'aria-label': label, onclick: onclick });
  }

  /* where the trainer was in each module, while the app stays open */
  var place = {};

  function viewModule(main, id) {
    var m = mine(id);
    if (!m) return missing(main);
    main.classList.add('cr-wide');
    var at = place[id] = place[id] || { sel: null, tab: 'preview', q: '', kind: 'all', gone: {} };
    /* auto: nothing has been changed by hand, so a new choice can make a new draft */
    var d = m.draft || { los: outcomes().some(function (c) { return c.id === m.category; }) ? [m.category] : [], marks: total(m) || 20, cat: false, auto: !m.tasks.length };
    var bank = D.bank.all(all(), m.id), byKey = {};
    bank.forEach(function (e) { byKey[D.bank.key(e.task)] = e; });
    function entryOf(t) { return t.src || t.type === 'bank' ? byKey[D.bank.key(t)] : null; }
    function taken() { var o = {}; m.tasks.forEach(function (t) { o[D.bank.key(t)] = true; }); return o; }
    function selected() { return m.tasks.filter(function (t) { return t.id === at.sel; })[0] || m.tasks[0]; }

    /* ---- changes, each of which can be undone ---- */

    var toast = el('div', { class: 'cr-toast', role: 'status' }), hide = null;
    function say(text, undo) {
      clearTimeout(hide);
      D.clear(toast).appendChild(el('span', { text: text }));
      if (undo) toast.appendChild(el('button', { type: 'button', text: 'Undo', onclick: function () { undo(); say('Undone.'); } }));
      toast.classList.add('is-on');
      hide = setTimeout(function () { toast.classList.remove('is-on'); }, 8000);
    }
    function change(text, fn, keepsAuto) {
      var was = copy({ tasks: m.tasks, skills: m.skills, draft: d }), sel = at.sel;
      if (fn() === false) return;
      if (!keepsAuto) d.auto = false;
      m.draft = d; touch(m); drawAll();
      say(text, function () { m.tasks = was.tasks; m.skills = was.skills; d = m.draft = was.draft; at.sel = sel; touch(m); drawAll(); });
    }

    function taskFrom(e, marks) {
      var t = Object.assign(copy(e.task), { id: D.record.newId(), src: 1, note: d.cat ? '' : e.note });
      if (t.type !== 'sim') t.marks = marks || e.marks;
      setSkill(m, t, e.skill || e.prompt);
      return t;
    }

    /* the trainer's own and reworded tasks stay; the rest are chosen again */
    function draft() {
      var own = m.tasks.filter(function (t) { return !t.src; }), had = taken();
      m.tasks = own;
      var left = d.marks - total(m), fresh = {};
      /* on "Draft again", prefer tasks that were not in the last draft */
      var keep = taken();
      Object.keys(had).forEach(function (k) { fresh[k] = true; });
      var picked = D.bank.draft(bank, d, left, fresh);
      if (picked.reduce(function (n, p) { return n + p.marks; }, 0) < left) picked = D.bank.draft(bank, d, left, keep);
      m.tasks = own.concat(picked.map(function (p) { return taskFrom(p.entry, p.marks); }));
      /* skills nothing uses any more, unless results may already mention them */
      if (!live(m.id)) m.skills = m.skills.filter(function (s) { return m.tasks.some(function (t) { return t.skill === s.n; }); });
      at.sel = null; at.tab = 'preview';
    }
    function setUp(fn) {
      if (d.auto) change('New draft ready.', function () { fn(); draft(); }, true);
      else { fn(); m.draft = d; touch(m); drawAll(); }
    }

    /* ---- the choices ---- */

    var setup = el('div', { class: 'cr-setup' }), list = el('section'), side = el('section', { class: 'cr-side' });
    var tryBtn = btn('Try it', function () { go('try/' + m.id); });

    function drawSetup() {
      var marks = input(d.marks || '', function () {}, { type: 'number', min: '1', max: '100', class: 'dl-input cr-marks' });
      marks.addEventListener('change', function () {
        var n = Math.round(Number(marks.value));
        if (n >= 1 && n <= 100) setUp(function () { d.marks = n; }); else marks.value = d.marks;
      });
      D.clear(setup).appendChild(el('div', { class: 'cr-group' }, [el('span', { text: 'Outcomes' }), el('div', { class: 'cr-chips' }, outcomes().map(function (c) {
        var on = d.los.indexOf(c.id) !== -1;
        return toggle(short(c), on, function () { setUp(function () { d.los = on ? d.los.filter(function (x) { return x !== c.id; }) : d.los.concat(c.id); }); }, c.name);
      }))]));
      setup.appendChild(el('label', { class: 'cr-group' }, [el('span', { text: 'Total marks' }), marks]));
      setup.appendChild(el('div', { class: 'cr-group' }, [el('span', { text: 'For' }), el('div', { class: 'cr-chips' }, [false, true].map(function (cat) {
        return toggle(cat ? 'CAT' : 'Practice', d.cat === cat, function () {
          if (d.cat === cat) return;
          setUp(function () {
            d.cat = cat;
            /* the built-in hints give the method away, so a CAT goes without them */
            m.tasks.forEach(function (t) { var e = entryOf(t); if (e) t.note = cat ? '' : e.note; });
          });
        });
      }))]));
      setup.appendChild(btn(m.tasks.length ? 'Draft again' : 'Draft the test', function () {
        change('New draft ready.', function () { draft(); d.auto = true; }, true);
      }, !m.tasks.length, { disabled: !d.los.length }));
    }

    /* ---- the tasks ---- */

    var sum = el('h2');
    function drawSum() {
      var n = total(m);
      sum.textContent = m.tasks.length ? plural(m.tasks.length, 'task') + ', ' + plural(n, 'mark') + (d.auto || n === d.marks ? '' : ' (you asked for ' + d.marks + ')') : 'No tasks yet';
      tryBtn.disabled = !m.tasks.some(function (t) { return !C.taskProblems(t).length; });
    }
    function advice() {
      if (!m.tasks.length) return d.los.length ? null : 'Choose the outcomes this module covers. DigiLit then drafts it for you to adjust.';
      if (d.auto && total(m) < d.marks) return 'The bank has only ' + plural(total(m), 'mark') + ' of tasks for this. Add another outcome, or make your own task.';
      var met = m.tasks.filter(function (t) { var e = entryOf(t); return e && !e.fresh; }).length;
      return d.cat && met ? met + ' of these ' + m.tasks.length + ' tasks are already in DigiLit, so trainees may have practised them.' : null;
    }
    function meta(e, t) {
      var lo = loName(e ? e.lo : ''), bad = t && C.taskProblems(t).length;
      return [e ? e.kind : D.bank.kindOf(t), lo, bad ? 'not finished' : !e ? 'Your own' : e.from ? 'From “' + e.from + '”' : e.fresh ? 'New to trainees' : 'Already in DigiLit'].filter(Boolean).join(' · ');
    }

    function drawList() {
      drawSum();
      var note = advice();
      D.clear(list).appendChild(el('div', { class: 'cr-head' }, [sum, el('a', { class: 'cr-link', href: '#make/' + m.id, text: 'Make your own task' })]));
      if (note) list.appendChild(el('p', { class: 'cr-prompt', text: note }));
      list.appendChild(el('ol', { class: 'cr-tasks' }, m.tasks.map(function (t, i) {
        var e = entryOf(t), on = selected() === t, name = 'task ' + (i + 1);
        var marks = t.type === 'sim' ? el('span', { class: 'cr-fixed', title: 'Set by what the task marks. Edit the task to change it.', text: plural(C.marksOf(t) || 0, 'mark') })
          : marksInput(t.marks, function (v) { t.marks = v; d.auto = false; m.draft = d; touch(m); drawSum(); }, 'Marks for ' + name);
        return el('li', { class: on ? 'is-on' : '' }, [
          el('button', { class: 'cr-open', type: 'button', 'aria-label': 'Show ' + name + ': ' + (t.prompt || 'Untitled task'), 'aria-current': on ? 'true' : null, onclick: function () {
            at.sel = t.id; at.tab = 'preview'; drawList(); drawSide();
            if (side.getBoundingClientRect().top > window.innerHeight * 0.8) side.scrollIntoView();
          } }, [el('span', { class: 'cr-n', text: String(i + 1) }), el('span', [el('b', { text: t.prompt || 'Untitled task' }), el('small', { text: meta(e, t) })])]),
          el('span', { class: 'cr-rowbtns' }, [marks,
            e ? el('button', { class: 'cr-link', type: 'button', text: 'Swap', 'aria-label': 'Swap ' + name, onclick: function () { swap(t, e); } })
              : el('a', { class: 'cr-link', href: '#task/' + m.id + '.' + t.id, text: 'Edit', 'aria-label': 'Edit ' + name }),
            el('button', { class: 'cr-x', type: 'button', text: '✕', title: 'Remove', 'aria-label': 'Remove ' + name, onclick: function () {
              change('Task removed.', function () { m.tasks.splice(m.tasks.indexOf(t), 1); });
            } })])
        ]);
      })));
    }

    function swap(t, e) {
      at.gone[D.bank.key(t)] = true;
      var next = D.bank.swap(bank, e, Object.assign(taken(), at.gone));
      if (!next) {                         /* been through them all: start round again */
        at.gone = {};
        next = D.bank.swap(bank, e, taken());
      }
      if (!next) { say('Nothing else like this is left in the bank.'); return; }
      change(D.norm(next.skill) === D.norm(e.skill) ? 'Swapped for a task on the same skill.' : 'Swapped for a similar task.', function () {
        var n = taskFrom(next, t.marks);
        m.tasks[m.tasks.indexOf(t)] = n; at.sel = n.id; at.tab = 'preview';
      });
    }

    /* ---- beside them: the chosen task, or the bank ---- */

    function drawSide() {
      closeSim();
      D.clear(side).appendChild(el('div', { class: 'cr-tabs' }, [['preview', 'Preview'], ['bank', 'Add from the bank']].map(function (x) {
        return el('button', { type: 'button', text: x[1], 'aria-pressed': at.tab === x[0] ? 'true' : 'false', onclick: function () { at.tab = x[0]; drawSide(); } });
      })));
      if (at.tab === 'bank') drawBank(); else drawPreview();
    }

    function drawPreview() {
      var t = selected();
      if (!t) { side.appendChild(el('p', { class: 'muted', text: 'The task you choose is shown here.' })); return; }
      var skill = m.skills.filter(function (s) { return s.n === t.skill; })[0], i = m.tasks.indexOf(t), bad = C.taskProblems(t);
      side.appendChild(el('p', { class: 'cr-ask', text: t.prompt || 'Untitled task' }));
      if (t.note) side.appendChild(el('p', { class: 'item-note', text: t.note }));
      if (bad.length) side.appendChild(problemsBox(bad));
      else side.appendChild(picture(C.item(m, t)));
      if (skill) side.appendChild(el('p', { class: 'muted cr-skill', text: 'Skill: ' + skill.text }));
      if (t.credit) side.appendChild(el('p', { class: 'item-credit', text: t.credit }));
      side.appendChild(el('div', { class: 'cr-add' }, [
        el('a', { class: 'dl-btn dl-btn-ghost', href: '#task/' + m.id + '.' + t.id, text: 'Edit' }),
        btn('Move up', function () { shift(t, -1); }, false, { disabled: i === 0 }),
        btn('Move down', function () { shift(t, 1); }, false, { disabled: i === m.tasks.length - 1 }),
        t.type === 'bank' ? null : btn('Copy', function () { change('Task copied.', function () { var c = copy(t); c.id = D.record.newId(); delete c.src; m.tasks.splice(i + 1, 0, c); at.sel = c.id; }); })
      ]));
    }
    function shift(t, by) {
      change('Task moved.', function () { move(m.tasks, m.tasks.indexOf(t), by); at.sel = t.id; });
    }

    /* A look at the task. Simulators are drawn at full size and scaled to fit, and
       cannot be clicked here: "Try it" is for that. */
    function picture(item) {
      if (item.type === 'sim' || item.type === 'hotspot' || item.type === 'spot') {
        var body = el('div', { class: 'item-body item-' + item.type }), frame = el('div', { class: 'cr-frame', inert: 'inert', 'aria-hidden': 'true' }, [body]);
        setTimeout(function () {
          if (!frame.isConnected) return;
          D.itemTypes[item.type].render(body, item, { setAnswer: function () {}, getAnswer: function () {}, attach: function (inst) { open = inst; } });
          var k = Math.min(1, frame.clientWidth / 940);
          if (item.type === 'sim') { body.style.width = '940px'; body.style.transform = 'scale(' + k + ')'; frame.style.height = body.offsetHeight * k + 'px'; }
        }, 0);
        return frame;
      }
      var right = item.type === 'choice' ? [item.answer] : item.type === 'multi' ? item.answer : null;
      var lines = item.options || item.accept || item.steps || item.left.map(function (l, i) { return l + ' → ' + item.right[item.answer[i]]; });
      return el(item.type === 'order' ? 'ol' : 'ul', { class: 'cr-answers is-' + item.type }, lines.map(function (x, i) {
        return el('li', [el('span', { text: x }), right && right.indexOf(i) !== -1 ? el('b', { text: 'Right answer' }) : null]);
      }));
    }

    function drawBank() {
      var box = input(at.q, function (v) { at.q = v; results(); }, { type: 'search', placeholder: 'folder, chart, phishing' });
      var kinds = el('div', { class: 'cr-chips' }), found = el('p', { class: 'muted', role: 'status' }), out = el('ul', { class: 'cr-hits' });
      side.appendChild(field('Search the bank', box));
      side.appendChild(kinds); side.appendChild(found); side.appendChild(out);
      side.appendChild(el('p', [el('a', { class: 'cr-link', href: '#resources', text: 'Reading and tutorials for each outcome' })]));
      results();

      function results() {
        var q = D.norm(at.q), words = q.split(' '), have = taken();
        D.clear(kinds);
        [['all', 'All'], ['sim', 'Simulations'], ['q', 'Questions'], ['mine', 'Made by trainers']].forEach(function (k) {
          if (k[0] === 'mine' && !bank.some(function (e) { return e.from; })) return;
          kinds.appendChild(toggle(k[1], at.kind === k[0], function () { at.kind = k[0]; results(); }));
        });
        var hits = bank.filter(function (e) {
          if (have[D.bank.key(e.task)]) return false;
          if (at.kind === 'mine' ? !e.from : at.kind !== 'all' && (at.kind === 'sim') !== e.sim) return false;
          if (!q) return at.kind === 'mine' || !d.los.length || d.los.indexOf(e.lo) !== -1;
          var text = D.norm(e.prompt + ' ' + e.skill + ' ' + e.kind);
          return words.every(function (w) { return text.indexOf(w) !== -1; });
        });
        found.textContent = plural(hits.length, 'item') + (q ? ' in the whole bank' : at.kind === 'mine' || !d.los.length ? '' : ' in ' + outcomes().filter(function (c) { return d.los.indexOf(c.id) !== -1; }).map(short).join(', '))
          + (hits.length > 40 ? '. Showing 40: search to narrow it.' : '');
        D.clear(out);
        hits.slice(0, 40).forEach(function (e) {
          out.appendChild(el('li', [el('span', [el('span', { text: e.prompt }), el('small', { text: meta(e) })]),
            btn('Add', function () {
              change('Added as task ' + (m.tasks.length + 1) + '.', function () { var t = taskFrom(e); m.tasks.push(t); at.sel = t.id; });
            }, false, { 'aria-label': 'Add: ' + e.prompt })]));
        });
      }
    }

    /* ---- the rest: name, details, files ---- */

    function details() {
      function set(k) { return function (v) { m[k] = v; touch(m); }; }
      function check(key, title, text) {
        var c = el('input', { type: 'checkbox', checked: m[key] ? 'checked' : null });
        c.addEventListener('change', function () { m[key] = c.checked; touch(m); });
        return el('label', { class: 'cr-check' }, [c, el('span', [el('b', { text: title }), el('small', { text: text })])]);
      }
      var counts = el('div');
      function drawCounts() {
        D.clear(counts);
        if (m.category !== 'custom') counts.appendChild(check('counts', 'Required for this learning outcome', 'Every student will then have to pass it, including those who already finished the outcome. Leave it off to make it an extra.'));
      }
      drawCounts();
      return el('details', { class: 'cr-details' }, [
        el('summary', { text: 'Details: your name, pass mark, where it belongs' }),
        el('div', { class: 'cr-form' }, [
          field('Your name', input(m.author, set('author'), { maxlength: '80' }), 'Shown to trainees.'),
          field('What it covers', area(m.blurb, set('blurb'), { rows: '2', maxlength: '300' })),
          field('Pass mark (%)', input(m.pass, function (v) { set('pass')(Number(v)); }, { type: 'number', min: '1', max: '100' })),
          field('Where it belongs', pick(m.category, [['custom', 'On its own: Modules from your trainers']].concat(outcomes().map(function (c) { return [c.id, c.name]; })),
            function (v) { m.category = v; if (v === 'custom') m.counts = false; touch(m); drawCounts(); })),
          counts,
          check('shuffle', 'Shuffle the tasks', 'Everyone gets the same tasks, each trainee in a different order.')
        ]),
        el('div', { class: 'action-row' }, [
          btn('Save as a file', function () {
            D.download('digilit-module-' + (D.norm(m.name).replace(/[^a-z0-9]+/g, '-') || 'untitled') + '.json', JSON.stringify(bundle([m])), 'application/json');
          }),
          btn('Copy module', function () {
            var c = copy(m); c.id = newId(); c.name = (m.name || 'Untitled module') + ' (copy)'; c.updated = Date.now();
            store.modules.push(c); saveSoon(); go('module/' + c.id);
          }),
          btn(live(m.id) ? 'Undo my changes' : 'Delete module', function () {
            if (!confirm(live(m.id) ? 'Go back to the published version of this module? Your changes will be lost.' : 'Delete “' + (m.name || 'Untitled module') + '” and its tasks? This cannot be undone.')) return;
            store.modules = store.modules.filter(function (x) { return x.id !== m.id; }); saveSoon(); go('create');
          })
        ]),
        el('p', { class: 'muted', text: 'Your work is saved in this browser as you go. To work on it elsewhere, or keep it safe, save it as a file.' })
      ]);
    }

    /* everything is drawn afresh, so put the keyboard and the scroll back where they were */
    function drawAll() {
      var was = document.activeElement, label = was && main.contains(was) && (was.getAttribute('aria-label') || was.textContent), top = side.scrollTop;
      drawSetup(); drawList(); drawSide();
      side.scrollTop = top;
      var same = label && [].filter.call(main.querySelectorAll('button, input'), function (n) { return (n.getAttribute('aria-label') || n.textContent) === label; })[0];
      if (same) same.focus({ preventScroll: true });
    }

    main.appendChild(el('a', { class: 'backlink', href: '#create', text: '‹ All modules' }));
    main.appendChild(el('div', { class: 'cr-title' }, [
      input(m.name, function (v) { m.name = v; touch(m); }, { class: 'cr-name', maxlength: '80', placeholder: 'Name this module', 'aria-label': 'Module name' }),
      tryBtn, btn('Publish', function () { go('publish/' + m.id); }, true)
    ]));
    main.appendChild(setup);
    main.appendChild(el('div', { class: 'cr-cols' }, [list, side]));
    main.appendChild(details());
    main.appendChild(toast);
    drawAll();
  }

  /* ---------------- making a task by hand ---------------- */

  var ABOUT = { sim: 'Trainees do it in Windows, Word, Excel, PowerPoint, email or a browser. You show DigiLit the right result once.',
    choice: 'One right answer.', multi: 'More than one right answer.', typein: 'One or two words.', order: 'Steps to sort.', match: 'Two columns to join up.', spot: 'Your own photo or screenshot.' };

  function viewMake(main, id) {
    var m = mine(id);
    if (!m) return missing(main);
    main.appendChild(el('a', { class: 'backlink', href: '#module/' + m.id, text: '‹ ' + (m.name || 'Untitled module') }));
    main.appendChild(el('h1', { class: 'tr-h1', text: 'Make your own task' }));
    main.appendChild(el('ul', { class: 'cr-types' }, Object.keys(C.TYPES).reverse().map(function (type) {
      return el('li', [el('button', { type: 'button', onclick: function () { addTask(m, type); } }, [el('b', { text: C.TYPES[type] }), el('small', { text: ABOUT[type] })])]);
    })));
    main.appendChild(el('h2', { text: 'Or start a simulation from a tutorial' }));
    main.appendChild(el('p', { class: 'muted', text: 'The simulator is set up for you and the steps stay beside it. Follow them once, then choose the marks.' }));
    var here = m.draft ? m.draft.los : [m.category];
    var tuts = D.tutorials(), near = tuts.filter(function (x) { return here.indexOf(loOf(x.skill)) !== -1; });
    main.appendChild(el('ul', { class: 'cr-types' }, near.concat(tuts.filter(function (x) { return near.indexOf(x) === -1; })).map(function (x) {
      return el('li', [el('button', { type: 'button', onclick: function () { makeFrom(m, x); } }, [el('b', { text: x.title }), el('small', { text: loName(loOf(x.skill)) + ' · ' + K.name(x.env) })])]);
    })));
    main.appendChild(el('p', { class: 'muted', text: 'Tasks you finish are kept in the bank, so you can add them to your other modules too.' }));
  }

  function addTask(m, type, more, skill) {
    var t = { id: D.record.newId(), type: type, prompt: '', note: '', marks: 1, skill: (m.tasks[m.tasks.length - 1] || {}).skill || 0 };
    if (type === 'choice') { t.options = ['', '', '', '']; t.answer = -1; }
    if (type === 'multi') { t.options = ['', '', '', '']; t.answer = []; }
    if (type === 'typein') t.accept = [''];
    if (type === 'order') t.steps = ['', '', ''];
    if (type === 'match') t.pairs = [['', ''], ['', ''], ['', '']];
    if (type === 'sim') t.rules = [];
    Object.assign(t, more);
    if (skill) setSkill(m, t, skill);
    m.tasks.push(t);
    if (m.draft) m.draft.auto = false;
    if (place[m.id]) place[m.id].sel = t.id;
    touch(m); go('task/' + m.id + '.' + t.id);
  }

  /* ---------------- one task ---------------- */

  var open = null;           /* the live simulator on screen, if any */
  function closeSim() { if (open) { try { open.destroy(); } catch (e) {} open = null; } }

  function setSkill(m, t, text) {
    text = text.trim();
    if (!text) { t.skill = 0; return; }
    var s = m.skills.filter(function (k) { return D.norm(k.text) === D.norm(text); })[0];
    if (!s) { s = { n: m.nextSkill++, text: text }; m.skills.push(s); }
    t.skill = s.n;
  }

  function split(arg) { var i = arg.indexOf('.'); return i === -1 ? [arg] : [arg.slice(0, i), arg.slice(i + 1)]; }

  function viewTask(main, arg) {
    var ids = split(arg || ''), m = mine(ids[0]);
    var t = m && m.tasks.filter(function (x) { return x.id === ids[1]; })[0];
    if (!t) return missing(main);
    main.classList.add('cr-wide');
    var todo = el('div');
    /* once reworded, it is the trainer's own and a new draft will not replace it */
    function changed() { if (t.type !== 'bank') delete t.src; if (m.draft) m.draft.auto = false; touch(m); D.clear(todo).appendChild(problemsBox(C.taskProblems(t))); }

    var skill = m.skills.filter(function (k) { return k.n === t.skill; })[0];
    var skillBox = input(skill ? skill.text : '', function () {}, { list: 'cr-skills', maxlength: '160', placeholder: 'For example: Create folders and organise files' });
    /* on leaving the box, not on each letter: every new wording makes a new skill */
    skillBox.addEventListener('change', function () { setSkill(m, t, skillBox.value); changed(); });

    main.appendChild(el('a', { class: 'backlink', href: '#module/' + m.id, text: '‹ ' + (m.name || 'Untitled module') }));
    main.appendChild(el('h1', { class: 'tr-h1', text: C.TYPES[t.type] || 'Ready-made task' }));
    main.appendChild(todo);
    main.appendChild(el('section', { class: 'card' }, [
      el('div', { class: 'cr-form' }, [
        t.type === 'bank' ? el('p', { class: 'cr-prompt', text: t.prompt }) : field('Instruction for the trainee', area(t.prompt, function (v) { t.prompt = v; changed(); }, { rows: '2', maxlength: '600' }),
          t.type === 'sim' ? 'For example: Create a folder called Assignments inside Documents.' : null),
        field('Skill it shows', skillBox, 'Results and milestones are reported by skill. Use the same wording for tasks that show the same skill.'),
        field('Extra note (optional)', input(t.note, function (v) { t.note = v; changed(); })),
        t.type === 'sim' ? null : field('Marks', marksInput(t.marks, function (v) { t.marks = v; changed(); }))
      ]),
      el('datalist', { id: 'cr-skills' }, m.skills.map(function (k) { return el('option', { value: k.text }); }))
    ]));

    var body = el('div');
    main.appendChild(body);
    if (EDIT[t.type]) EDIT[t.type](body, t, changed, m);
    else body.appendChild(el('p', { class: 'muted', text: 'DigiLit marks this task itself, so its instruction and what it checks cannot be changed. To ask for something different, make your own task.' }));

    main.appendChild(el('div', { class: 'action-row' }, [
      btn('Try this task', function () {
        if (C.taskProblems(t).length) { alert('Finish the task first:\n\n' + C.taskProblems(t).join('\n')); return; }
        go('try/' + m.id + '.' + t.id);
      }, true),
      el('a', { class: 'dl-btn dl-btn-ghost', href: '#module/' + m.id, text: 'Done' })
    ]));
    D.clear(todo).appendChild(problemsBox(C.taskProblems(t)));
  }

  var EDIT = {};

  /* rows of things that can be added and removed */
  function rows(body, title, hint, get, blank, drawRow, addText, changed, onRemove) {
    var box = el('section', { class: 'card' });
    body.appendChild(box);
    (function draw() {
      D.clear(box);
      box.appendChild(el('h2', { text: title }));
      if (hint) box.appendChild(el('p', { class: 'muted', text: hint }));
      get().forEach(function (_, i) {
        box.appendChild(el('div', { class: 'cr-row' }, drawRow(i, draw).concat([
          mini('✕', 'Remove', function () { get().splice(i, 1); if (onRemove) onRemove(i); draw(); changed(); }, get().length < 2)])));
      });
      box.appendChild(btn(addText, function () { get().push(blank()); draw(); changed(); var f = box.querySelectorAll('.cr-row input.dl-input'); if (f.length) f[f.length - 1].focus(); }));
    })();
  }

  function answers(many) {
    return function (body, t, changed) {
      rows(body, 'Answers', (many ? 'Tick every right answer.' : 'Mark the right answer.') + ' Trainees see them in a random order.',
        function () { return t.options; }, function () { return ''; }, function (i) {
          var c = el('input', { type: many ? 'checkbox' : 'radio', name: 'cr-right', 'aria-label': 'Answer ' + (i + 1) + ' is right', checked: (many ? t.answer.indexOf(i) !== -1 : t.answer === i) ? 'checked' : null });
          c.addEventListener('change', function () {
            if (!many) t.answer = i;
            else t.answer = t.answer.filter(function (a) { return a !== i; }).concat(c.checked ? [i] : []);
            changed();
          });
          return [c, input(t.options[i], function (v) { t.options[i] = v; changed(); }, { 'aria-label': 'Answer ' + (i + 1) })];
        }, 'Add an answer', changed, function (i) {
          if (many) t.answer = t.answer.filter(function (a) { return a !== i; }).map(function (a) { return a > i ? a - 1 : a; });
          else t.answer = t.answer === i ? -1 : t.answer > i ? t.answer - 1 : t.answer;
        });
    };
  }
  EDIT.choice = answers(false);
  EDIT.multi = answers(true);

  EDIT.typein = function (body, t, changed) {
    rows(body, 'Accepted answers', 'Add every wording you would accept. Capital letters and extra spaces do not matter.', function () { return t.accept; },
      function () { return ''; }, function (i) { return [input(t.accept[i], function (v) { t.accept[i] = v; changed(); }, { 'aria-label': 'Accepted answer ' + (i + 1) })]; }, 'Add another wording', changed);
  };

  EDIT.order = function (body, t, changed) {
    rows(body, 'Steps', 'Write them in the right order. Trainees see them shuffled.', function () { return t.steps; }, function () { return ''; },
      function (i, draw) {
        return [el('b', { text: String(i + 1) }), input(t.steps[i], function (v) { t.steps[i] = v; changed(); }, { 'aria-label': 'Step ' + (i + 1) }),
          mini('▲', 'Move up', function () { move(t.steps, i, -1); draw(); changed(); }, i === 0),
          mini('▼', 'Move down', function () { move(t.steps, i, 1); draw(); changed(); }, i === t.steps.length - 1)];
      }, 'Add a step', changed);
  };

  EDIT.match = function (body, t, changed) {
    rows(body, 'Pairs', 'Write each pair side by side. The right-hand side is shuffled for trainees. All pairs must be right to earn the marks.', function () { return t.pairs; },
      function () { return ['', '']; }, function (i) {
        return [0, 1].map(function (s) { return input(t.pairs[i][s], function (v) { t.pairs[i][s] = v; changed(); }, { 'aria-label': 'Pair ' + (i + 1) + (s ? ', right side' : ', left side') }); });
      }, 'Add a pair', changed);
  };

  /* ---------------- picture ---------------- */

  /* Phone photos are several megabytes; this keeps a module small enough to share. */
  function shrink(file) {
    return new Promise(function (ok, fail) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = function () { URL.revokeObjectURL(url); fail(); };
      img.src = url;
    });
  }

  EDIT.spot = function (body, t, changed) {
    var box = el('section', { class: 'card' });
    body.appendChild(box);
    (function draw() {
      D.clear(box);
      box.appendChild(el('h2', { text: 'Picture' }));
      box.appendChild(filePicker(t.image ? 'Change the picture' : 'Choose a picture', { accept: 'image/*' }, function (f) {
        shrink(f[0]).then(function (d) { t.image = d; t.box = null; changed(); draw(); }, function () { alert('That file could not be opened as a picture.'); });
      }));
      if (!t.image) return;
      box.appendChild(el('p', { class: 'cr-gap', text: 'Drag a box around the part the trainee should click. They will not see the box.' }));
      var shape = el('span', { class: 'cr-box' });
      var img = el('img', { src: t.image, alt: '', draggable: 'false' });
      var wrap = el('div', { class: 'spot-wrap cr-spot' }, [img, shape]);
      function paint(b) {
        shape.style.display = b ? '' : 'none';
        if (b) { shape.style.left = b.x * 100 + '%'; shape.style.top = b.y * 100 + '%'; shape.style.width = b.w * 100 + '%'; shape.style.height = b.h * 100 + '%'; }
      }
      function at(e) {
        var r = img.getBoundingClientRect();
        return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) };
      }
      var from = null, now = null;
      wrap.addEventListener('pointerdown', function (e) { from = at(e); now = null; wrap.setPointerCapture(e.pointerId); e.preventDefault(); });
      wrap.addEventListener('pointermove', function (e) {
        if (!from) return;
        var p = at(e);
        now = { x: Math.min(from.x, p.x), y: Math.min(from.y, p.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) };
        paint(now);
      });
      wrap.addEventListener('pointerup', function () {
        if (now && now.w > 0.015 && now.h > 0.015) { t.box = now; changed(); }
        from = null; paint(t.box);
      });
      paint(t.box);
      box.appendChild(wrap);
      box.appendChild(field('Describe the picture (for trainees using a screen reader)', input(t.alt, function (v) { t.alt = v; changed(); })));
    })();
  };

  /* ---------------- simulation ---------------- */

  var SAMPLE_MAIL = {
    account: 'trainee@rvnp.ac.ke',
    files: { '/Documents': null, '/Downloads': null, '/Documents/my-cv.pdf': 'Curriculum vitae' },
    messages: [{ id: 1, folder: 'Inbox', date: '19 Oct 08:14', from: 'trainer@rvnp.ac.ke', fromName: 'Your Trainer', to: ['trainee@rvnp.ac.ke'], cc: [],
      subject: 'Welcome to the class', body: 'Good morning,\n\nPlease reply to confirm that you can read this message.\n\nRegards,\nYour Trainer', attachments: [] }]
  };

  EDIT.sim = function (body, t, changed) {
    var found = null;            /* what the last demonstration changed */
    var stage = !t.env ? 'pick' : !t.setup ? 'start' : t.rules.length ? 'marks' : 'do';
    var box = el('div');
    body.appendChild(box);
    draw();

    function to(s) { stage = s; draw(); }

    function mount(host, json) {
      closeSim();
      D.clear(host);
      host.className = 'sim-host sim-host-' + t.env;
      open = K.create(t.env, host, json);
    }

    function steps() {
      var names = [['start', '1. Starting point'], ['do', '2. Do the task'], ['marks', '3. Marks']];
      return el('ol', { class: 'cr-stage' }, names.map(function (n) { return el('li', { class: n[0] === stage ? 'is-on' : '', 'aria-current': n[0] === stage ? 'step' : null, text: n[1] }); }));
    }

    function draw() {
      closeSim();
      D.clear(box);
      if (stage === 'pick') return drawPick();
      var card = el('section', { class: 'card' }, [steps()]);
      box.appendChild(card);
      if (stage === 'marks') return drawMarks(card);
      /* steps to follow stay in view beside the simulator */
      var work = el('div'), beside = el('aside', { class: 'cr-guide', 'aria-label': 'Steps to follow' });
      card.appendChild(el('div', { class: 'cr-follow' }, [work, beside]));
      drawGuide(beside);
      (stage === 'start' ? drawStart : drawDo)(work);
    }

    function drawPick() {
      box.appendChild(el('section', { class: 'card' }, [
        el('h2', { text: 'Which simulator?' }),
        el('div', { class: 'cr-add' }, K.envs.map(function (e) { return btn(K.name(e), function () { t.env = e; changed(); to('start'); }); }))
      ]));
    }

    /* the steps of a tutorial: one of ours, or any the trainer pastes in */
    function drawGuide(aside, edit) {
      var g = t.guide;
      D.clear(aside);
      aside.parentNode.classList.toggle('has-steps', !!edit || !!(g && g.steps.length));
      if (!edit && g && g.steps.length) {
        aside.appendChild(el('h3', { text: g.title || 'Steps to follow' }));
        aside.appendChild(el('ol', g.steps.map(function (x) { return el('li', { text: x }); })));
        var from = lesson(g);
        if (from) aside.appendChild(from);
        aside.appendChild(el('p', { class: 'muted', text: 'Trainees do not see these steps.' }));
        aside.appendChild(btn('Edit the steps', function () { drawGuide(aside, true); }));
        return;
      }
      if (!edit) {
        aside.appendChild(btn('Follow a tutorial’s steps', function () { drawGuide(aside, true); }));
        return;
      }
      var text = area(g ? g.steps.join('\n') : '', function () {}, { rows: '9', maxlength: '4000' });
      aside.appendChild(field('Steps, one on each line', text, 'Paste them from any tutorial. They stay here while you set up and do the task.'));
      aside.appendChild(el('div', { class: 'action-row' }, [
        btn('Keep these steps', function () {
          var lines = text.value.split('\n').map(function (x) { return x.replace(/^\s*(?:[•*\-–]|\d+[.)])\s*/, '').trim(); }).filter(Boolean);
          if (lines.length) t.guide = Object.assign({}, g, { steps: lines }); else delete t.guide;
          changed(); drawGuide(aside);
        }, true),
        btn('Cancel', function () { drawGuide(aside); })
      ]));
      text.focus();
    }

    /* 1 ---- what the trainee finds when the task opens */
    function drawStart(card) {
      if (window.innerWidth < 700) card.appendChild(el('p', { class: 'cr-warn', text: 'Simulations need a bigger screen. Save the module as a file and load it on a computer to make this task.' }));
      card.appendChild(el('p', { text: 'Set up what the trainee should find when the task opens. Use the simulator itself, or the tools above it.' }));
      var tools = el('div', { class: 'cr-tools' }), host = el('div');
      card.appendChild(tools); card.appendChild(host);
      var json = t.setup || (t.env === 'mail' ? copy(SAMPLE_MAIL) : {});
      mount(host, json);
      if (START[t.env]) {
        START[t.env](tools, {
          get: function () { return json = K.capture(t.env, open.state, json); },
          put: function (j) { json = j; mount(host, j); }
        });
      }
      card.appendChild(el('div', { class: 'action-row' }, [
        btn('This is the starting point', function () {
          var next = K.capture(t.env, open.state, json);
          if (t.rules.length && !same(next, t.setup)) {
            if (!confirm('Changing the starting point clears the marks you set for this task. You will do the task again and choose them afresh.')) return;
            t.rules = [];
          }
          t.setup = next; found = null; changed(); to(t.rules.length ? 'marks' : 'do');
        }, true),
        btn('Choose another simulator', function () {
          if (t.setup && !confirm('Choose another simulator? This clears the starting point and marks for this task.')) return;
          t.env = null; t.setup = null; t.rules = []; found = null; changed(); to('pick');
        })
      ]));
    }

    /* 2 ---- the trainer shows what a perfect answer looks like */
    function drawDo(card) {
      card.appendChild(el('p', { text: 'Now do the task yourself, exactly as a perfect trainee would. DigiLit will compare before and after.' }));
      if (t.prompt) card.appendChild(el('p', { class: 'cr-prompt', text: t.prompt }));
      var host = el('div'), note = el('p', { class: 'cr-warn', role: 'status' });
      card.appendChild(host); card.appendChild(note);
      note.style.display = 'none';
      mount(host, t.setup);
      var before = K.facts(t.env, open.state);
      card.appendChild(el('div', { class: 'action-row' }, [
        btn('I have done the task', function () {
          /* a cell being typed in commits just after it loses focus */
          setTimeout(function () {
            if (!open) return;
            var after = K.facts(t.env, open.state);
            var list = K.changes(t.env, before, after, t.setup);
            if (!list.length) {
              note.style.display = '';
              note.textContent = 'Nothing has changed that could be marked. Do the task in the simulator first. If you used a dialog, make sure you finished it.';
              return;
            }
            found = list.map(function (c) { return { k: c.k, on: c.on, pick: 0, marks: 1, options: c.options }; });
            if (!found.some(function (c) { return c.on; })) found[0].on = true;
            K.keeps(t.env, before, after, t.setup).forEach(function (r) { found.push({ k: r.k, on: false, pick: 0, must: true, options: [r] }); });
            collect(); to('marks');
          }, 60);
        }, true),
        btn('Start again', function () { draw(); }),
        btn('Change the starting point', function () { to('start'); })
      ]));
    }

    function collect() {
      t.rules = found.filter(function (c) { return c.on; }).map(function (c) {
        var o = c.options[c.pick], r = { k: c.k, op: o.op, v: o.v, label: o.label };
        if (c.must) r.must = true; else r.marks = c.marks;
        return r;
      });
      changed();
    }

    /* 3 ---- which of the changes earn marks */
    function drawMarks(card) {
      var sum = el('p', { class: 'tr-line' });
      function tot() { sum.textContent = 'This task is worth ' + plural(C.marksOf(t), 'mark') + '.'; }

      function line(c) {
        var tick = el('input', { type: 'checkbox', checked: c.on ? 'checked' : null, 'aria-label': c.options[c.pick].label });
        var worth = c.must ? null : marksInput(c.marks, function (v) { c.marks = v; collect(); tot(); }, 'Marks for: ' + c.options[c.pick].label);
        tick.addEventListener('change', function () { c.on = tick.checked; row.classList.toggle('is-off', !c.on); collect(); tot(); });
        var row = el('div', { class: 'cr-row cr-rule' + (c.on ? '' : ' is-off') }, [tick,
          c.options.length > 1
            ? pick(c.pick, c.options.map(function (o, i) { return [i, o.label]; }), function (v) { c.pick = Number(v); collect(); }, { 'aria-label': 'What to check' })
            : el('span', { class: 'cr-label', text: c.options[0].label }),
          worth]);
        return row;
      }

      if (found) {
        var earns = found.filter(function (c) { return !c.must; }), musts = found.filter(function (c) { return c.must; });
        card.appendChild(el('p', { text: 'These things changed when you did the task. Tick the ones that matter and give each its marks. A trainee earns marks for each one they get right.' }));
        earns.forEach(function (c) { card.appendChild(line(c)); });
        if (musts.length) {
          card.appendChild(el('h3', { text: 'Must stay true' }));
          card.appendChild(el('p', { class: 'muted', text: 'If a trainee breaks one of these, the whole task earns nothing.' }));
          musts.forEach(function (c) { card.appendChild(line(c)); });
        }
      } else {
        card.appendChild(el('p', { text: 'What earns marks in this task:' }));
        t.rules.forEach(function (r) {
          card.appendChild(el('div', { class: 'cr-row cr-rule' }, [el('span', { class: 'cr-label', text: r.label }),
            r.must ? el('small', { text: 'must stay true' }) : marksInput(r.marks, function (v) { r.marks = v; changed(); tot(); }, 'Marks for: ' + r.label)]));
        });
        card.appendChild(el('p', { class: 'muted', text: 'To choose different things, do the task again.' }));
      }
      card.appendChild(sum); tot();
      card.appendChild(el('div', { class: 'action-row' }, [
        btn('Do the task again', function () { to('do'); }),
        btn('Change the starting point', function () { to('start'); })
      ]));
    }
  };

  /* Tools for setting up things the simulators have no button for.
     sim.get() -> the simulator as JSON; sim.put(json) restarts it from JSON. */
  var START = {};

  function cleanName(v) { return v.trim().replace(/[\/\\:*?"<>|]/g, ''); }

  function fileAdder(tools, sim, key) {
    var name = el('input', { class: 'dl-input', type: 'text', placeholder: 'notes.docx', 'aria-label': 'File name', maxlength: '80' });
    function dirs() { var f = sim.get()[key]; return Object.keys(f).filter(function (p) { return f[p] === null; }).sort(); }
    var folder = el('select', { class: 'dl-select', 'aria-label': 'Folder' });
    function fill() {
      var was = folder.value || '/Documents';
      D.clear(folder);
      dirs().forEach(function (d) { folder.appendChild(el('option', { value: d, text: d.slice(1).replace(/\//g, ' › '), selected: d === was ? 'selected' : null })); });
    }
    folder.addEventListener('focus', fill);
    fill();
    tools.appendChild(el('div', { class: 'cr-tool' }, [el('b', { text: 'Add a file' }), name, el('span', { text: 'in' }), folder,
      btn('Add', function () {
        var n = cleanName(name.value), j = sim.get();
        if (!n) { name.focus(); return; }
        if (!(folder.value in j[key])) { fill(); alert('That folder is not there any more. Choose another.'); return; }
        j[key][folder.value + '/' + n] = 'Sample file';
        name.value = ''; sim.put(j);
      })]));
  }

  START.os = function (tools, sim) {
    tools.appendChild(el('div', { class: 'cr-tool' }, [el('b', { text: 'Version' }),
      pick(sim.get().flavour, [['win11', 'Windows 11'], ['win10', 'Windows 10']], function (v) { var j = sim.get(); j.flavour = v; sim.put(j); }, { 'aria-label': 'Windows version' })]));
    fileAdder(tools, sim, 'fs');
    tools.appendChild(el('p', { class: 'muted', text: 'Make folders, open windows, delete things or change settings in the simulator itself.' }));
  };

  START.word = function (tools, sim) {
    var words = area(sim.get().doc.paragraphs.filter(function (p) { return !p.table; }).map(function (p) { return p.text; }).join('\n'), function () {}, { rows: '5', 'aria-label': 'Text of the document' });
    tools.appendChild(el('div', { class: 'cr-tool is-tall' }, [el('b', { text: 'Text of the document, one line per paragraph' }), words,
      btn('Put it in the document', function () {
        var j = sim.get(), old = j.doc.paragraphs.filter(function (p) { return !p.table; });
        var plain = { bold: false, italic: false, underline: false, strike: false, sub: false, sup: false, highlight: null, align: 'left', style: 'Normal',
          font: 'Calibri', size: 12, color: '#1b1b1b', list: null, indent: 0, lineSpacing: 1, shading: null };
        j.doc.paragraphs = words.value.replace(/\s+$/, '').split('\n').map(function (line, i) { return Object.assign({}, plain, old[i], { text: line }); });
        j.doc.tables = 0; j.doc.sel = 0;
        sim.put(j);
      })]));
  };

  START.excel = function (tools, sim) {
    var grid = area('', function () {}, { rows: '4', 'aria-label': 'Data to paste', placeholder: 'Item\tPrice\nBooks\t1200\nPens\t300' });
    tools.appendChild(el('div', { class: 'cr-tool is-tall' }, [el('b', { text: 'Paste data copied from Excel, or type straight into the cells' }), grid,
      btn('Put it in from cell A1', function () {
        var j = sim.get(), cut = false;
        grid.value.replace(/\s+$/, '').split('\n').forEach(function (line, r) {
          line.split('\t').forEach(function (v, c) {
            if (c > 9 || r >= D.sheetSize.rows) { cut = cut || !!v.trim(); return; }
            if (v.trim()) j.cells['ABCDEFGHIJ'.charAt(c) + (r + 1)] = v.trim();
          });
        });
        sim.put(j);
        if (cut) alert('The simulator has 10 columns and ' + D.sheetSize.rows + ' rows. Anything past that was left out.');
      })]));
  };

  START.ppt = function (tools) {
    tools.appendChild(el('p', { class: 'muted', text: 'Add slides and type on them in the simulator below.' }));
  };

  /* a list of things edited through a small form */
  function formList(tools, title, items, nameOf, addText, onAdd, onEdit, onRemove) {
    tools.appendChild(el('div', { class: 'cr-tool is-tall' }, [el('b', { text: title }),
      el('ul', { class: 'cr-items' }, items.map(function (x, i) {
        return el('li', [el('span', { text: nameOf(x) }), mini('Edit', 'Edit ' + nameOf(x), function () { onEdit(i); }), mini('✕', 'Remove ' + nameOf(x), function () { onRemove(i); })]);
      })),
      btn(addText, onAdd)]));
  }

  function form(tools, fields, value, onSave, onCancel) {
    var v = Object.assign({}, value);
    D.clear(tools).appendChild(el('form', { class: 'cr-form cr-subform', onsubmit: function (e) { e.preventDefault(); onSave(v); } }, fields.map(function (f) {
      function set(x) { v[f.key] = x; }
      if (f.check) {
        var c = el('input', { type: 'checkbox', checked: v[f.key] ? 'checked' : null });
        c.addEventListener('change', function () { set(c.checked); });
        return el('label', { class: 'cr-check' }, [c, el('span', { text: f.label })]);
      }
      var a = { required: f.need ? 'required' : null };
      return field(f.label, f.options ? pick(v[f.key], f.options, set) : f.tall ? area(v[f.key], set, Object.assign({ rows: '4' }, a)) : input(v[f.key], set, a), f.hint);
    }).concat([el('div', { class: 'action-row' }, [el('button', { class: 'dl-btn dl-btn-primary', type: 'submit', text: 'Save' }), btn('Cancel', onCancel)])])));
  }

  function commas(v) { return String(v || '').split(/[,;]/).map(function (x) { return x.trim(); }).filter(Boolean); }

  START.mail = function (tools, sim) {
    var F = [
      { key: 'fromName', label: 'From (name)', need: true }, { key: 'from', label: 'From (email address)', need: true },
      { key: 'subject', label: 'Subject', need: true }, { key: 'cc', label: 'Copied to (Cc)', hint: 'Email addresses, separated by commas. Needed for Reply all tasks.' },
      { key: 'body', label: 'Message', tall: true, need: true }, { key: 'files', label: 'Attached files', hint: 'File names, separated by commas.' },
      { key: 'folder', label: 'Folder', options: [['Inbox', 'Inbox'], ['Archive', 'Archive'], ['Spam', 'Junk Email'], ['Trash', 'Deleted Items']] }
    ];
    function edit(i) {
      var j = sim.get(), old = j.messages[i] || { folder: 'Inbox' };
      form(tools, F, Object.assign({}, old, { cc: (old.cc || []).join(', '), files: (old.attachments || []).map(function (a) { return a.name; }).join(', ') }), function (v) {
        j = sim.get();
        var msg = { id: old.id || j.messages.reduce(function (n, x) { return Math.max(n, x.id); }, 0) + 1, folder: v.folder, read: false, date: old.date || '19 Oct 09:12',
          from: v.from.trim(), fromName: v.fromName.trim(), to: old.to || [j.account], cc: commas(v.cc), subject: v.subject, body: v.body,
          attachments: commas(v.files).map(function (n) { return { name: cleanName(n), size: 120 }; }) };
        if (i === undefined) j.messages.unshift(msg); else j.messages[i] = msg;
        sim.put(j); draw();
      }, draw);
    }
    function draw() {
      D.clear(tools);
      var j = sim.get();
      formList(tools, 'Messages', j.messages, function (m) { return (m.subject || '(no subject)') + ' — ' + (m.fromName || m.from); }, 'Add a message',
        function () { edit(); }, edit, function (i) { var n = sim.get(); n.messages.splice(i, 1); sim.put(n); draw(); });
      fileAdder(tools, sim, 'files');
    }
    draw();
  };

  START.browser = function (tools, sim) {
    var F = [
      { key: 'url', label: 'Address', need: true, hint: 'For example: library.example/opening-hours' }, { key: 'title', label: 'Title', need: true },
      { key: 'text', label: 'What the page says', tall: true }, { key: 'file', label: 'File to download from it (optional)', hint: 'For example: timetable.pdf' },
      { key: 'words', label: 'Words that find it in a search', hint: 'Words in the title work already.' },
      { key: 'unsafe', label: 'Show it as an unsafe site', check: true }, { key: 'ad', label: 'Show it as a sponsored result', check: true }
    ];
    function edit(i) {
      form(tools, F, (sim.get().pages || [])[i], function (v) {
        var url = v.url.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/\/+$/, '').replace(/\s+/g, '-');
        if (url.indexOf('.') === -1) { alert('An address needs a dot in it, such as library.example.'); return; }
        var j = sim.get(), page = { url: url, title: v.title.trim(), text: v.text || '', file: cleanName(v.file || ''), words: v.words || '', unsafe: !!v.unsafe, ad: !!v.ad };
        j.pages = j.pages || [];
        if (j.pages.some(function (p, n) { return p.url === url && n !== i; })) { alert('You already have a page at that address.'); return; }
        if (i === undefined) j.pages.push(page); else j.pages[i] = page;
        sim.put(j); draw();
      }, draw);
    }
    function draw() {
      D.clear(tools);
      formList(tools, 'Your own web pages', sim.get().pages || [], function (p) { return p.title + ' — ' + p.url; }, 'Add a page',
        function () { edit(); }, edit, function (i) { var j = sim.get(); j.pages.splice(i, 1); sim.put(j); draw(); });
      tools.appendChild(el('p', { class: 'muted', text: 'The polytechnic, weather, news and scam sites are already there. The page and bookmarks you leave open are what the trainee starts with.' }));
    }
    draw();
  };

  /* ---------------- trying it out ---------------- */

  function viewTry(main, arg) {
    var ids = split(arg || ''), m = mine(ids[0]);
    if (!m) return missing(main);
    main.classList.add('cr-wide');
    var one = ids[1];
    var tasks = m.tasks.filter(function (t) { return !C.taskProblems(t).length && (!one || t.id === one); });
    var skipped = one ? 0 : m.tasks.length - tasks.length;
    var back = one ? '#task/' + m.id + '.' + one : '#module/' + m.id;
    if (!tasks.length) return missing(main);
    var i = 0, got = {};
    main.appendChild(el('a', { class: 'backlink', href: back, text: '‹ Back to editing' }));
    main.appendChild(el('p', { class: 'cr-prompt', text: 'You are trying this out. Nothing is recorded.' + (skipped ? ' ' + plural(skipped, 'unfinished task') + ' left out.' : '') }));
    var stage = el('div');
    main.appendChild(stage);
    draw();

    function draw() {
      closeSim();
      D.clear(stage);
      var t = tasks[i], item = C.item(m, t), answer, checked = el('div', { 'aria-live': 'polite' });
      stage.appendChild(el('p', { class: 'run-count', text: 'Task ' + (i + 1) + ' of ' + tasks.length + ' · ' + plural(item.marks, 'mark') }));
      stage.appendChild(el('p', { class: 'prompt', text: item.prompt }));
      if (item.note) stage.appendChild(el('p', { class: 'item-note', text: item.note }));
      var body = el('div', { class: 'item-body item-' + item.type });
      stage.appendChild(body);
      D.itemTypes[item.type].render(body, item, { setAnswer: function (v) { answer = v; }, getAnswer: function () { return answer; }, attach: function (inst) { open = inst; } });
      if (item.credit) stage.appendChild(el('p', { class: 'item-credit', text: item.credit }));
      stage.appendChild(checked);
      stage.appendChild(el('div', { class: 'action-row' }, [
        btn('Check my answer', function () { setTimeout(check, 60); }, true),
        btn('Start this task again', draw),
        i < tasks.length - 1 ? btn('Next task', function () { i++; draw(); }) : null
      ]));

      function check() {
        var n = got[t.id] = D.markItem(item, answer, open), full = n === item.marks;
        D.clear(checked).appendChild(el('section', { class: 'card tr-hit ' + (full ? 'is-pass' : 'is-work') }, [
          el('h2', { text: n + ' of ' + plural(item.marks, 'mark') }),
          item.rules ? el('ul', { class: 'skill-list' }, K.mark(item.rules, K.facts(item.env, open.state)).lines.map(function (l) {
            return el('li', [el('span', { class: 'skill-dot ' + (l.ok ? 'mastered' : 'practice') }), el('span', { text: (l.ok ? '✓ ' : '✗ ') + l.label }),
              el('em', { text: l.must ? 'must stay true' : (l.ok ? l.marks : 0) + '/' + l.marks })]);
          })) : null,
          Object.keys(got).length === tasks.length && tasks.length > 1
            ? el('p', { class: 'tr-line', text: 'All tasks tried: ' + tasks.reduce(function (s, x) { return s + got[x.id]; }, 0) + ' of ' + plural(tasks.reduce(function (s, x) { return s + C.marksOf(x); }, 0), 'mark') + '. The pass mark is ' + m.pass + '%.' }) : null
        ]));
      }
    }
  }

  /* ---------------- hooks for trainer.js ---------------- */

  D.create = {
    find: function (id) { return find(id) || live(id); },
    leave: function () { closeSim(); flush(); },
    views: { create: viewList, resources: viewResources, module: viewModule, make: viewMake, publish: viewPublish, task: viewTask, 'try': viewTry }
  };

})(window.DIGILIT);
