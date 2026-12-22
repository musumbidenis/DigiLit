/* DigiLit — the result record that travels from a trainee's screen to the
   trainer app, as a QR code or a file. Both apps load this file, so the writer
   and the reader cannot drift apart.

   An attempt:
     { id, moduleId, moduleName, got, items, score, passed, minutes,
       at: 'YYYY-MM-DD HH:MM', learner: { name, admno, classGroup },
       skills: [{ id: 'win11.5', correct, total }],
       custom: { name, pass, category, counts } }     only for a trainer's module

   got, items, correct and total are all marks; a built-in task is worth 1.

   As QR text (one line, '|' between fields):
     DLR1|id|module|got|items|minutes|at|admno|class|name|skills|custom|check
   custom is 'pass~category~counts~name', and is left out for built-in modules.
   skills is '5-1-2,6-1-1': standard 5, 1 of 2 tasks correct; standard 6, 1 of 1.
   Only tested standards are listed.

   The check catches damaged and foreign codes. It is NOT security: this code
   runs on the trainee's machine, so someone determined could forge a record. */
(function (D) {
  'use strict';

  var TAG = 'DLR1';

  function hash(str) {
    var h = 5381, i;
    for (i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function packField(v) {
    return String(v == null ? '' : v).trim().replace(/[%|]/g, function (c) { return c === '%' ? '%25' : '%7C'; });
  }
  function unpackField(v) { return v.replace(/%7C/g, '|').replace(/%25/g, '%'); }

  function text(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 80); }

  function newId() {
    var s = '';
    while (s.length < 9) s += Math.floor(Math.random() * 36).toString(36);
    return s;
  }

  /* Attempts saved before ids existed get one worked out from their contents,
     so the same attempt always has the same id however often it is scanned. */
  function idOf(a) {
    var l = a.learner || {};
    return a.id || 'h' + hash([l.admno, l.name, a.moduleId, a.at, a.got].join('~'));
  }

  function whole(v) { return /^\d{1,5}$/.test(String(v)) ? Number(v) : NaN; }

  /* Turns anything record-shaped into a clean attempt, or throws an Error whose
     message can be shown to the trainer. Score and pass are worked out here
     rather than believed. */
  function clean(raw) {
    var l = (raw && raw.learner) || {};
    var mod = raw && D.modulesById[raw.moduleId];
    var c = raw && raw.custom, own = null;
    if (c && /^x1[a-z0-9]{7}$/.test(raw.moduleId) && text(c.name) && whole(c.pass) >= 1 && whole(c.pass) <= 100) {
      own = { name: text(c.name), pass: whole(c.pass), category: text(c.category), counts: !!c.counts };
    }
    if (!mod && !own) throw new Error('This result is for a module this app does not know. Reload the trainer app to update it.');
    var got = whole(raw.got), items = whole(raw.items);
    if (!(items > 0 && got <= items)) throw new Error('The marks in this result do not make sense.');
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(raw.at)) throw new Error('The date in this result does not make sense.');
    var learner = { name: text(l.name), admno: text(l.admno), classGroup: text(l.classGroup) };
    if (!D.record.studentKey(learner)) throw new Error('This result has no name or admission number on it.');
    var out = {
      moduleId: raw.moduleId, moduleName: own ? own.name : mod.name,
      got: got, items: items, score: got / items,
      /* the pass mark in force when it was sat, even if the module has changed since */
      passed: got / items >= (own ? own.pass / 100 : D.passMark(mod)),
      minutes: whole(raw.minutes) || 1, at: raw.at, learner: learner,
      skills: (Array.isArray(raw.skills) ? raw.skills : []).filter(function (k) {
        /* a trainer's module can gain skills after this copy of it was loaded */
        var known = own ? k && String(k.id).indexOf(raw.moduleId + '.') === 0 && whole(String(k.id).slice(raw.moduleId.length + 1)) > 0 : k && mod.standardsById[k.id];
        return known && whole(k.total) > 0 && whole(k.correct) <= whole(k.total);
      }).map(function (k) { return { id: k.id, correct: whole(k.correct), total: whole(k.total) }; })
    };
    if (own) out.custom = own;
    out.id = text(idOf({ id: raw.id, learner: l, moduleId: raw.moduleId, at: raw.at, got: raw.got }));
    return out;
  }

  D.record = {
    newId: newId,
    clean: clean,

    /* One student = one admission number, ignoring case, spaces and slashes.
       Without an admission number, the name has to do. */
    studentKey: function (l) {
      var adm = String(l.admno || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      return adm || (D.norm(l.name) ? 'name:' + D.norm(l.name) : '');
    },

    encode: function (a) {
      var skills = (a.skills || []).filter(function (k) { return k.total; }).map(function (k) {
        return k.id.slice(a.moduleId.length + 1) + '-' + k.correct + '-' + k.total;
      }).join(',');
      var body = [TAG, idOf(a), a.moduleId, a.got, a.items, a.minutes, a.at,
        a.learner.admno, a.learner.classGroup, a.learner.name, skills]
        .concat(a.custom ? [[a.custom.pass, a.custom.category, a.custom.counts ? 1 : 0, a.custom.name].join('~')] : [])
        .map(packField).join('|');
      return body + '|' + hash(body);
    },

    decode: function (str) {
      str = String(str || '').trim();
      if (str.slice(0, 3) !== 'DLR') throw new Error('That is not a DigiLit result code.');
      if (str.slice(0, 5) !== TAG + '|') throw new Error('This code is from a different version of DigiLit. Reload both apps.');
      var cut = str.lastIndexOf('|');
      var f = str.slice(0, cut).split('|').map(unpackField);
      if ((f.length !== 11 && f.length !== 12) || hash(str.slice(0, cut)) !== str.slice(cut + 1)) {
        throw new Error('This code is damaged or has been changed.');
      }
      var own = f[11] ? f[11].split('~') : null;
      return clean({
        custom: own && { pass: own[0], category: own[1], counts: own[2] === '1', name: own.slice(3).join('~') },
        id: f[1], moduleId: f[2], got: f[3], items: f[4], minutes: f[5], at: f[6],
        learner: { admno: f[7], classGroup: f[8], name: f[9] },
        skills: f[10] ? f[10].split(',').map(function (p) {
          var b = p.split('-');
          return { id: f[2] + '.' + b[0], correct: b[1], total: b[2] };
        }) : []
      });
    },

    /* Raw attempts inside any file DigiLit writes: a trainee's saved result, a
       record-sheet JSON export, or a trainer backup. */
    fromFile: function (data) {
      if (Array.isArray(data)) return data;
      if (data && data.app === 'DigiLit trainer') return data.attempts || [];
      if (data && data.app === 'DigiLit' && data.module) {
        return [{
          id: data.id, moduleId: data.module.id, got: data.itemsCorrect, items: data.itemsTotal,
          minutes: data.minutes, at: data.finishedAt, learner: data.learner, skills: data.skills, custom: data.custom
        }];
      }
      throw new Error('That is not a DigiLit results file.');
    }
  };

})(window.DIGILIT);
