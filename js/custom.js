/* DigiLit — modules made in the trainer app, turned into ordinary modules.

   Stored module:
     { id: 'x1a2b3c4d', name, blurb, author, category, counts, pass: 85,
       skills: [{ n: 1, text }], nextSkill, updated,
       shuffle,          trainees get the tasks in a random order
       tasks: [{ id, type, prompt, note, skill: 1, marks, ...per type }] }
   A task of type 'bank' is a built-in one: { type: 'bank', ref: 'word-01' }.

   Skill and task numbers are never reused: results already collected refer to
   them. It is data only. Nothing a trainer types is ever run as code. */
(function (D) {
  'use strict';

  var TYPES = { choice: 'Choose one answer', multi: 'Choose every right answer', typein: 'Type a short answer', order: 'Put steps in order',
    match: 'Match pairs', spot: 'Click the right part of a picture', sim: 'Simulation' };

  /* Both apps start without the simulators and the built-in tasks: the first
     screen needs only the names of published modules and their skills. */
  var light = !D.simkit;

  function list(v) { return Array.isArray(v) ? v : []; }
  function full(v) { return !!String(v == null ? '' : v).trim(); }
  function uniq(xs) { return xs.map(D.norm).filter(function (x, i, a) { return a.indexOf(x) === i; }).length === xs.length; }
  function whole(n) { return typeof n === 'number' && isFinite(n) && n >= 1 && n <= 100 && Math.floor(n) === n; }

  function marksOf(t) {
    if (t.type !== 'sim') return t.marks;
    return list(t.rules).reduce(function (n, r) { return n + (r.must ? 0 : r.marks); }, 0);
  }

  /* the built-in task a trainer's module points at */
  function builtIn(ref) {
    for (var i = 0; i < D.modules.length; i++) {
      var hit = D.modules[i].custom ? null : D.modules[i].items.filter(function (it) { return it.id === ref; })[0];
      if (hit) return hit;
    }
    return null;
  }

  /* What still stops this task being used, in words the trainer can act on. */
  function taskProblems(t) {
    var out = [];
    if (t.type === 'bank') {
      if (!builtIn(t.ref)) return ['This ready-made task is not in this version of DigiLit.'];
      if (!whole(t.marks)) out.push('Give it marks: a whole number from 1 to 100.');
      return out;
    }
    if (!TYPES[t.type]) return ['This kind of task is not known to this version of DigiLit.'];
    if (!full(t.prompt)) out.push('Write the instruction.');
    if (!t.skill) out.push('Say which skill it shows.');
    if (t.type !== 'sim' && !whole(t.marks)) out.push('Give it marks: a whole number from 1 to 100.');
    var opts = list(t.options);
    if (t.type === 'choice' || t.type === 'multi') {
      if (opts.length < 2 || !opts.every(full)) out.push('Fill in at least two answers, and remove any empty ones.');
      else if (!uniq(opts)) out.push('Two of the answers are the same.');
      if (t.type === 'choice' && !(t.answer >= 0 && t.answer < opts.length)) out.push('Pick the right answer.');
      if (t.type === 'multi' && !list(t.answer).length) out.push('Tick the right answers.');
    }
    if (t.type === 'typein' && !list(t.accept).some(full)) out.push('Write at least one accepted answer.');
    if (t.type === 'order' && (list(t.steps).length < 2 || !t.steps.every(full) || !uniq(t.steps))) out.push('Fill in at least two different steps.');
    if (t.type === 'match') {
      var p = list(t.pairs);
      if (p.length < 2 || !p.every(function (x) { return full(x[0]) && full(x[1]); })) out.push('Fill in at least two complete pairs.');
    }
    if (t.type === 'spot') {
      if (!/^data:image\//.test(t.image || '')) out.push('Add a picture.');
      else if (!t.box) out.push('Draw a box around the right part of the picture.');
    }
    if (t.type === 'sim') {
      if (!D.simkit || D.simkit.envs.indexOf(t.env) === -1) out.push('Choose a simulator.');
      else if (!t.setup) out.push('Set the starting point.');
      else if (!list(t.rules).some(function (r) { return !r.must; })) out.push('Do the task once and choose what earns marks.');
      else if (!t.rules.every(function (r) { return r.must || whole(r.marks); })) out.push('Every mark must be a whole number from 1 to 100.');
    }
    return out;
  }

  function moduleProblems(m) {
    var out = [];
    if (!full(m.name)) out.push('Name the module.');
    if (!whole(m.pass)) out.push('Set a pass mark from 1 to 100%.');
    if (!list(m.tasks).length) out.push('Add at least one task.');
    var bad = list(m.tasks).filter(function (t) { return taskProblems(t).length; }).length;
    if (bad) out.push(bad + (bad === 1 ? ' task is' : ' tasks are') + ' not finished.');
    return out;
  }

  /* one stored task -> the item shape the runner uses */
  function item(m, t) {
    if (t.type === 'bank') {
      return Object.assign({}, builtIn(t.ref), { id: m.id + '-' + t.id, skills: [m.id + '.' + t.skill], note: t.note || '', marks: t.marks, moduleId: m.id });
    }
    var it = { id: m.id + '-' + t.id, type: t.type, skills: [m.id + '.' + t.skill], prompt: t.prompt, note: t.note || '', credit: t.credit, marks: marksOf(t), moduleId: m.id };
    if (t.type === 'choice' || t.type === 'multi') { it.options = t.options; it.answer = t.answer; it.keepOrder = t.keepOrder; }
    if (t.type === 'typein') it.accept = t.accept.filter(full);
    if (t.type === 'order') { it.steps = t.steps; it.answer = t.steps.map(function (_, i) { return i; }); }
    if (t.type === 'match') {
      /* pairs that share a right-hand side share one option */
      it.left = t.pairs.map(function (p) { return p[0]; });
      it.right = []; it.answer = {};
      t.pairs.forEach(function (p, i) {
        var at = it.right.map(D.norm).indexOf(D.norm(p[1]));
        if (at === -1) at = it.right.push(p[1]) - 1;
        it.answer[i] = at;
      });
    }
    if (t.type === 'spot') { it.image = t.image; it.box = t.box; it.alt = t.alt || ''; }
    if (t.type === 'sim') { it.env = t.env; it.setup = t.setup; it.rules = t.rules; }
    return it;
  }

  function ensureCategory() {
    if (D.categories.some(function (c) { return c.id === 'custom'; })) return;
    D.categories.push({ id: 'custom', name: 'Modules from your trainers', blurb: 'Made by your trainers for this class.' });
  }

  function unregister(id) {
    D.modules = D.modules.filter(function (x) { return x.id !== id; });
    delete D.modulesById[id];
  }

  function register(m, stub) {
    if (!/^x1[a-z0-9]{7}$/.test(m.id)) throw new Error('bad module id');
    unregister(m.id);
    var cat = D.categories.some(function (c) { return c.id === m.category; }) ? m.category : 'custom';
    if (cat === 'custom') ensureCategory();
    var used = {};
    list(m.tasks).forEach(function (t) { used[t.skill] = true; });
    return D.registerModule({
      id: m.id, category: cat, name: m.name, blurb: m.blurb || '', author: m.author || '', custom: true, shuffle: !!m.shuffle, stub: !!stub,
      mirrors: cat !== 'custom' && !!m.counts, pass: m.pass / 100,
      standards: list(m.skills).filter(function (s) { return stub || used[s.n]; }).map(function (s) { return { id: m.id + '.' + s.n, text: s.text }; }),
      items: light ? [] : list(m.tasks).map(function (t) { return item(m, t); })
    });
  }

  function skip(m, e) { console.error('DigiLit: skipped the module "' + (m && m.name) + '"', e); }

  /* The simulators and built-in tasks are here now: give the published modules
     their tasks, and drop any that this version of DigiLit cannot run. */
  function wake() {
    if (!light) return;
    light = false;
    D.custom.published = D.custom.published.filter(function (m) {
      var bad = moduleProblems(m);
      if (bad.length) { unregister(m.id); skip(m, bad.join(' ')); return false; }
      register(m);
      return true;
    });
  }

  D.custom = { TYPES: TYPES, wake: wake, item: item, register: register, unregister: unregister, marksOf: marksOf,
    taskProblems: taskProblems, moduleProblems: moduleProblems, published: [] };

  /* custom/modules.js calls this. One bad module must not stop the rest. */
  D.loadCustom = function (data) {
    list(data && data.modules).forEach(function (m) {
      try {
        if (!light && moduleProblems(m).length) throw new Error(moduleProblems(m).join(' '));
        register(m);
        D.custom.published.push(m);
      } catch (e) { skip(m, e); }
    });
  };

})(window.DIGILIT);
