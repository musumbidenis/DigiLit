/* DigiLit trainer app: the bank of ready-made tasks, and the drafting of a test
   from it.

   The bank is every built-in task, the open questions in resources/library.js,
   the extra tasks in extra.js, and whatever trainers have made themselves. An entry:
     { prompt, skill, lo: category id, sim, kind, note, fresh, marks, task }
   task is what goes into a module. A question is copied, so it can be reworded.
   A built-in simulation is marked by code, so the module only points at it:
     { type: 'bank', ref: 'word-01' }

   fresh: trainees cannot have met it in DigiLit yet. */
(function (D) {
  'use strict';

  var K = D.simkit;
  function key(t) { return t.type === 'bank' ? t.ref : D.norm(t.prompt); }

  /* The built-in hints are left out: they often give the method away, and every
     module is an assessment. A trainer's own note on their own task is kept. */

  /* a built-in item as something a trainer's module can hold */
  function fromItem(it) {
    if (it.type === 'choice' || it.type === 'multi') {
      return { type: it.type, options: it.options.slice(), answer: it.type === 'multi' ? it.answer.slice() : it.answer, keepOrder: it.keepOrder };
    }
    if (it.type === 'typein' && it.accept && !it.pattern) return { type: 'typein', accept: it.accept.slice() };
    if (it.type === 'order') return { type: 'order', steps: it.answer.map(function (i) { return it.steps[i]; }) };
    /* a right-hand side that belongs to nothing cannot be written as pairs */
    if (it.type === 'match' && it.right.every(function (_, r) { return it.left.some(function (_, l) { return it.answer[l] === r; }); })) {
      return { type: 'match', pairs: it.left.map(function (l, i) { return [l, it.right[it.answer[i]]]; }) };
    }
    return { type: 'bank', ref: it.id };
  }

  function worth(type, skills) { return type === 'sim' ? (skills > 1 ? 4 : 3) : { choice: 1, typein: 1, hotspot: 1 }[type] || 2; }

  function kindOf(t, item) {
    if (item && item.type === 'sim') return (item.moduleId === 'win10' ? 'Windows 10' : item.env === 'os' ? 'Windows' : K.name(item.env)) + ' simulation';
    if (t.type === 'sim') return t.env ? K.name(t.env) + ' simulation' : 'Simulation';
    return { choice: 'Question', multi: 'Choose every right answer', typein: 'Short answer', order: 'Put in order', match: 'Match pairs' }[t.type] || 'Click the picture';
  }

  var fixed = null;
  function builtIn() {
    if (fixed) return fixed;
    fixed = [];
    D.modules.forEach(function (m) {
      if (m.custom) return;
      m.items.forEach(function (it) {
        var t = fromItem(it), s = m.standardsById[it.skills[0]];
        fixed.push({ prompt: it.prompt, skill: s ? s.text : m.name, lo: m.category, sim: it.type === 'sim', kind: kindOf(t, it), note: '',
          fresh: false, old: m.id === 'win10', marks: worth(it.type, it.skills.length), task: t });
      });
    });
    D.library.outcomes.forEach(function (o) {
      o.questions.forEach(function (q) {
        var t = { type: 'choice', options: q.options, answer: q.answer, credit: D.library.credit };
        fixed.push({ prompt: q.prompt, skill: q.skill, lo: o.id, sim: false, kind: 'Question', note: '', fresh: true, marks: 1, task: t });
      });
    });
    D.extra().forEach(function (c) {
      var m = D.modulesById[c.skill.split('.')[0]], t = c.task;
      fixed.push({ prompt: c.prompt, skill: m.standardsById[c.skill].text, lo: m.category, sim: t.type === 'sim', kind: kindOf(t), note: '',
        fresh: true, marks: t.type === 'sim' ? D.custom.marksOf(t) : worth(t.type, 1), task: t });
    });
    fixed.forEach(function (e) { e.task.prompt = e.prompt; });
    return fixed;
  }

  /* what trainers made themselves, in any module but this one */
  function made(modules, not) {
    var out = [];
    modules.forEach(function (m) {
      if (m.id === not) return;
      m.tasks.forEach(function (t) {
        if (t.src || t.type === 'bank' || D.custom.taskProblems(t).length) return;
        var s = m.skills.filter(function (k) { return k.n === t.skill; })[0];
        out.push({ prompt: t.prompt, skill: s ? s.text : '', lo: m.category, sim: t.type === 'sim', kind: kindOf(t), note: t.note || '', from: m.name || 'Untitled module',
          fresh: !D.custom.published.some(function (p) { return p.id === m.id; }), marks: D.custom.marksOf(t), task: t });
      });
    });
    return out;
  }

  /* Picks tasks worth `marks` in all: every outcome and as many different skills
     as possible, simulations and questions in turn, and the tasks
     trainees have not met first. -> [{ entry, marks }] */
  function draft(bank, want, marks, taken) {
    var out = [], skills = {}, los = {}, left = marks, simNext = true;
    var pool = D.shuffle(bank.filter(function (e) { return want.los.indexOf(e.lo) !== -1 && !e.old && !taken[key(e.task)]; }));
    function cost(e) {
      return (los[e.lo] || 0) * 100 + (skills[D.norm(e.skill)] || 0) * 10 + (e.sim === (simNext && left > 1) ? 0 : 6) + (e.fresh ? 0 : 3);
    }
    while (left > 0 && pool.length) {
      var best = pool.reduce(function (a, b) { return cost(b) < cost(a) ? b : a; });
      /* a trainer's simulation has its marks built in, so it has to fit */
      if (best.task.type === 'sim' && best.marks > left) { pool.splice(pool.indexOf(best), 1); continue; }
      var n = Math.min(left, best.marks);
      out.push({ entry: best, marks: n });
      pool.splice(pool.indexOf(best), 1);
      skills[D.norm(best.skill)] = (skills[D.norm(best.skill)] || 0) + 1;
      los[best.lo] = (los[best.lo] || 0) + 1;
      left -= n; simNext = !simNext;
    }
    return out;
  }

  /* another task like this one: same outcome and kind, same skill if there is one */
  function swap(bank, was, taken) {
    var like = D.shuffle(bank.filter(function (e) { return e.lo === was.lo && e.sim === was.sim && e !== was && !taken[key(e.task)] && (!e.old || was.old); }));
    return like.filter(function (e) { return D.norm(e.skill) === D.norm(was.skill); })[0] || like[0] || null;
  }

  D.bank = { key: key, kindOf: kindOf, draft: draft, swap: swap,
    all: function (modules, not) { return made(modules, not).concat(builtIn()); } };

})(window.DIGILIT);
