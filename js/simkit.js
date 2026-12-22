/* DigiLit — simulation tasks made without code.

   A trainer sets a simulator up, does the task once, and picks which of the
   resulting changes earn marks. This file is what makes that possible, for all
   six simulators alike:

     capture(env, state)   the simulator as it stands -> plain JSON to start from
     create(env, el, json) that JSON -> a live simulator
     facts(env, state)     the simulator as a flat list: 'cell:B7' -> 4800
     changes(env, a, b)    facts before and after -> rules worth offering
     mark(rules, facts)    marks earned

   A rule is data, never code: { k: fact, op: how to compare, v: value, label,
   marks }. A rule with `must` earns nothing, but breaking it scores the whole
   task 0 ("the original must still be there"). */
(function (D) {
  'use strict';

  function copy(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function quote(v, n) { v = String(v).replace(/\s+/g, ' ').trim(); n = n || 40; return '“' + (v.length > n ? v.slice(0, n) + '…' : v) + '”'; }
  function base(p) { return p.slice(p.lastIndexOf('/') + 1); }
  function parent(p) { return p.slice(0, p.lastIndexOf('/')) || '/'; }
  function where(p) { return p === '/' ? 'This PC' : p.slice(1).replace(/\//g, ' › '); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function list(v) { return Array.isArray(v) ? v : []; }

  /* ---------------- comparing ---------------- */

  var OPS = {
    is: function (a, v) {
      if (typeof v === 'number') return typeof a === 'number' && Math.abs(a - v) < 0.005;
      if (typeof v === 'string') return typeof a !== 'object' && a !== undefined && D.norm(a) === D.norm(v);
      return same(a, v);
    },
    exact: function (a, v) { return a === v; },             /* names, where capitals matter */
    gone: function (a) { return a === undefined; },
    some: function (a) { return a !== undefined && a !== null && D.norm(a) !== ''; },
    contains: function (a, v) { return D.norm(a).indexOf(D.norm(v)) !== -1; },
    min: function (a, v) { return typeof a === 'number' && a >= v; },
    max: function (a, v) { return typeof a === 'number' && a <= v; },
    formula: function (a) { return !!a; },
    has: function (a, v) { return list(a).indexOf(v) !== -1; },
    hasnt: function (a, v) { return list(a).indexOf(v) === -1; },
    searched: function (a, v) { return list(a).some(function (q) { return D.norm(q).indexOf(D.norm(v)) !== -1; }); },
    /* one sent message must satisfy everything in v at once */
    sent: function (a, v) {
      function lower(xs) { return list(xs).map(D.norm); }
      return list(a).some(function (m) {
        var to = lower(m.to), cc = lower(m.cc), bcc = lower(m.bcc);
        return lower(v.to).every(function (x) { return to.indexOf(x) !== -1; }) &&
          lower(v.cc).every(function (x) { return cc.indexOf(x) !== -1; }) &&
          lower(v.bcc).every(function (x) { return bcc.indexOf(x) !== -1; }) &&
          (v.subject === undefined || D.norm(m.subject) === D.norm(v.subject)) &&
          (!v.body || D.norm(m.body) !== '') &&
          (!v.mode || m.mode === v.mode) &&
          list(v.files).every(function (f) { return list(m.files).indexOf(f) !== -1; });
      });
    }
  };

  function test(rule, facts) { var f = OPS[rule.op]; return !!f && f(facts[rule.k], rule.v); }

  /* -> { earned, total, lines: [{ label, marks, ok, must }] } */
  function mark(rules, facts) {
    var out = { earned: 0, total: 0, lines: [] }, broken = false;
    rules.forEach(function (r) {
      var ok = test(r, facts);
      if (r.must) { if (!ok) broken = true; }
      else { out.total += r.marks; if (ok) out.earned += r.marks; }
      out.lines.push({ label: r.label, marks: r.must ? 0 : r.marks, ok: ok, must: !!r.must });
    });
    if (broken) out.earned = 0;
    return out;
  }

  /* ---------------- files, shared by Windows, email and browser ---------------- */

  function fileFacts(vfs, f) {
    vfs.paths().forEach(function (p) {
      var n = vfs.get(p);
      f['path:' + p] = n.type;
      if (n.type === 'file') f['text:' + p] = String(n.content || '');
    });
  }

  function filesOut(vfs) {
    var map = {};
    vfs.paths().forEach(function (p) { var n = vfs.get(p); map[p] = n.type === 'dir' ? null : String(n.content || ''); });
    return map;
  }

  /* ---------------- the six simulators ---------------- */

  var ENV = {};

  ENV.os = {
    name: 'Windows desktop',
    capture: function (s) {
      var files = filesOut(s.vfs), trash = [];
      s.vfs.trash.forEach(function (t) {
        var root = (t.fromPath === '/' ? '' : t.fromPath) + '/' + t.node.name;
        if (root in files) return;                    /* its place has been taken: cannot be put back */
        trash.push(root);
        (function walk(n, p) {
          files[p] = n.type === 'dir' ? null : String(n.content || '');
          Object.keys(n.children || {}).forEach(function (k) { walk(n.children[k], p + '/' + k); });
        })(t.node, root);
      });
      return {
        flavour: s.flavour, fs: files, trash: trash, settings: copy(s.settings),
        open: s.windows.map(function (w) {
          return { app: w.app, data: { path: w.data.path, section: w.data.section, file: w.data.file }, min: w.min, max: w.max };
        })
      };
    },
    ready: function (inst, j) {
      list(j.open).forEach(function (o, i) {
        var w = inst.state.windows[i];
        if (w && w.app === o.app) { w.min = !!o.min; w.max = !!o.max; }
      });
      inst.state.events = [];
      inst.update();
    },
    facts: function (s, f) {
      fileFacts(s.vfs, f);
      Object.keys(s.settings).forEach(function (k) { f['set:' + k] = s.settings[k]; });
      ['files', 'settings', 'editor', 'recycle'].forEach(function (a) {
        var w = s.windows.filter(function (x) { return x.app === a; }).pop();
        f['win:' + a] = !w ? 'closed' : w.min ? 'minimised' : w.max ? 'maximised' : 'open';
        if (w && a === 'files') f['at:files'] = w.data.path;
      });
      var front = s.windows.filter(function (w) { return w.id === s.focus && !w.min; })[0];
      f.front = front ? front.app : '';
      f.power = s.power;
      f.bin = s.vfs.trash.map(function (t) { return t.node.name; });
      f.search = s.events.filter(function (e) { return e.name === 'search'; }).map(function (e) { return String(e.detail || ''); });
    }
  };

  ENV.word = {
    name: 'Word processor',
    capture: function (s) { return { fileName: s.fileName, doc: copy(s.doc) }; },
    /* `doc` here is the whole document, not the paragraph list the banks use */
    start: function (j) { return { fileName: j.fileName }; },
    ready: function (inst, j) { if (j.doc) inst.state.doc = copy(j.doc); inst.update(); },
    facts: function (s, f) {
      var n = 0;
      s.doc.paragraphs.forEach(function (p) {
        if (p.table) return;                          /* inserting a table must not renumber the lines */
        n++;
        ['text', 'bold', 'italic', 'underline', 'strike', 'sub', 'sup', 'highlight', 'align', 'style', 'font',
          'size', 'color', 'list', 'indent', 'lineSpacing', 'shading'].forEach(function (k) {
          f['p' + n + ':' + k] = p[k] === undefined ? null : p[k];
        });
      });
      Object.keys(s.doc).forEach(function (k) {
        if (['paragraphs', 'sel', 'ruler', 'gridlines', 'findReplace'].indexOf(k) === -1) f['doc:' + k] = s.doc[k];
      });
      saveFacts(s, f);
    }
  };

  function saveFacts(s, f) { f.saved = !!s.saved; f.printed = !!s.printed; f.fileName = s.fileName; }

  ENV.excel = {
    name: 'Spreadsheet',
    capture: function (s) {
      var cells = {}, flags = {};
      Object.keys(s.sheet.cells).forEach(function (r) { cells[r] = s.sheet.cells[r].input; });
      Object.keys(s.sheet).forEach(function (k) {
        if (['cells', 'rowOrder'].indexOf(k) === -1 && typeof s.sheet[k] !== 'function') flags[k] = s.sheet[k];
      });
      return { fileName: s.fileName, cells: cells, flags: copy(flags), sheets: copy(s.sheets), activeSheet: s.activeSheet, active: s.active };
    },
    ready: function (inst, j) {
      Object.keys(j.flags || {}).forEach(function (k) { inst.state.sheet[k] = copy(j.flags[k]); });
      if (list(j.sheets).length) { inst.state.sheets = copy(j.sheets); inst.state.activeSheet = j.activeSheet || j.sheets[0]; }
      inst.update();
    },
    facts: function (s, f) {
      Object.keys(s.sheet.cells).forEach(function (r) {
        var c = s.sheet.cell(r);
        if (c.input === '') return;
        f['cell:' + r] = c.value;
        /* a formula has to refer to a cell: "=4800" is just typing the answer */
        if (c.formula && /[A-J]\d/i.test(c.formula)) f['fx:' + r] = ((c.formula.match(/^=\s*([A-Z]+)\(/i) || [])[1] || 'formula').toUpperCase();
      });
      Object.keys(s.sheet.format).forEach(function (r) {
        Object.keys(s.sheet.format[r]).forEach(function (k) { if (s.sheet.format[r][k]) f['fmt:' + r + ':' + k] = s.sheet.format[r][k]; });
      });
      f.charts = s.sheet.charts.length;
      f.sorted = s.sheet.sortedBy ? s.sheet.sortedBy.col + (s.sheet.sortedBy.asc ? ' ascending' : ' descending') : '';
      f.filter = s.sheet.filter ? String(s.sheet.filter.value) : '';
      f.sheets = s.sheets.slice();
      f.sheetCount = s.sheets.length;
      ['asTable', 'hasImage', 'frozen', 'printArea'].forEach(function (k) { f['sheet:' + k] = s.sheet[k] || ''; });
      saveFacts(s, f);
    }
  };

  ENV.ppt = {
    name: 'Presentation',
    capture: function (s) { return { fileName: s.fileName, deck: Object.assign(copy(s.deck), { slideshow: false }) }; },
    ready: function (inst, j) { if (j.deck) inst.state.deck = copy(j.deck); inst.update(); },
    facts: function (s, f) {
      f.slides = s.deck.slides.length;
      s.deck.slides.forEach(function (sl, i) {
        Object.keys(sl).forEach(function (k) { f['s' + (i + 1) + ':' + k] = k === 'body' ? list(sl.body).join(' ') : sl[k]; });
      });
      ['theme', 'variant', 'slideSize', 'slideNumbers', 'sections', 'bgStyle', 'slideshow'].forEach(function (k) {
        f['deck:' + k] = s.deck[k] === undefined ? null : s.deck[k];
      });
      saveFacts(s, f);
    }
  };

  function pageHtml(p) {
    var out = '<h1>' + D.esc(p.title) + '</h1>' + String(p.text || '').split(/\n+/).filter(Boolean)
      .map(function (t) { return '<p>' + D.esc(t) + '</p>'; }).join('');
    if (p.file) out += '<p><a data-download="' + D.esc(p.file) + '" class="site-dl">⬇ Download ' + D.esc(p.file) + '</a></p>';
    return out;
  }

  ENV.browser = {
    name: 'Web browser',
    capture: function (s, was) {
      return { pages: copy(list(was && was.pages)), bookmarks: s.bookmarks.slice(), files: filesOut(s.vfs),
        tabs: s.tabs.map(function (t) { return t.history[t.hidx]; }) };
    },
    /* the trainer's own pages join the built-in ones, and turn up in searches */
    start: function (j) {
      var web = {};
      list(j.pages).forEach(function (p) { web[p.url] = { title: p.title, secure: !p.unsafe, scam: !!p.unsafe, body: pageHtml(p) }; });
      return { web: web, bookmarks: j.bookmarks, tabs: list(j.tabs).length ? j.tabs : undefined,
        vfs: new D.VFS(Object.assign({ '/Downloads': null, '/Documents': null }, j.files)) };
    },
    ready: function (inst, j) {
      var mine = list(j.pages).map(function (p) {
        return { url: p.url, title: p.title, snippet: String(p.text || '').replace(/\s+/g, ' ').slice(0, 110), ad: !!p.ad,
          keys: D.norm(p.title + ' ' + (p.words || '')).split(/[^a-z0-9.]+/).filter(function (w) { return w.length > 2; }) };
      });
      if (mine.length) {
        inst.results = mine.filter(function (r) { return r.ad; }).concat(mine.filter(function (r) { return !r.ad; }), inst.results);
        inst.update();
      }
    },
    facts: function (s, f) {
      fileFacts(s.vfs, f);
      f.visited = s.visited.slice();
      f.bookmarks = s.bookmarks.slice();
      f.search = s.searches.slice();
      f.tabs = s.tabs.length;
      f.cleared = !!s.historyCleared;
      var t = s.tabs.filter(function (x) { return x.id === s.activeTab; })[0];
      f.page = t ? t.history[t.hidx] : '';
    }
  };

  ENV.mail = {
    name: 'Email',
    capture: function (s) {
      var msgs = [];
      Object.keys(s.folders).forEach(function (k) {
        s.folders[k].forEach(function (m) {
          msgs.push({ id: m.id, folder: k, read: m.read, date: m.date, from: m.from, fromName: m.fromName, to: m.to, cc: m.cc,
            subject: m.subject, body: m.body, attachments: list(m.attachments).map(function (a) { return { name: a.name, size: a.size || 1 }; }) });
        });
      });
      return { account: s.account, messages: copy(msgs), files: filesOut(s.vfs) };
    },
    start: function (j) {
      return { account: j.account, messages: copy(list(j.messages)),
        vfs: new D.VFS(Object.assign({ '/Documents': null, '/Downloads': null }, j.files)) };
    },
    ready: function (inst, j) {
      inst.state.nextId = list(j.messages).reduce(function (n, m) { return Math.max(n, (m.id || 0) + 1); }, inst.state.nextId);
    },
    facts: function (s, f) {
      fileFacts(s.vfs, f);
      f.sent = s.sent.map(function (m) {
        return { to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject || '', body: m.body || '', mode: m.mode,
          files: list(m.attachments).map(function (a) { return a.name; }) };
      });
      Object.keys(s.folders).forEach(function (k) {
        s.folders[k].forEach(function (m) { if (k !== 'Sent' && k !== 'Drafts') f['msg:' + m.id] = k; });
      });
      f.drafts = s.folders.Drafts.length;
    }
  };

  /* ---------------- describing changes ---------------- */

  var SET = { wallpaper: 'Desktop background', volume: 'Volume', brightness: 'Brightness', wifi: 'Wi-Fi network', theme: 'Theme',
    notifications: 'Notifications', nightlight: 'Night light', bluetooth: 'Bluetooth' };
  var WALL = { teal: 'Bloom', plum: 'Twilight', clay: 'Sunset', slate: 'Slate', moss: 'Meadow' };
  var APP = { files: 'File Explorer', settings: 'Settings', editor: 'Notepad', recycle: 'Recycle Bin' };
  var POWER = { shutdown: 'The computer is shut down', restart: 'The computer is restarted', lock: 'The computer is locked or signed out', sleep: 'The computer is asleep' };
  var FOLDER = { Inbox: 'Inbox', Archive: 'Archive', Spam: 'Junk Email', Trash: 'Deleted Items' };
  var LOOK = { bold: 'bold', italic: 'italic', underline: 'underlined', strike: 'struck through', sub: 'subscript', sup: 'superscript', titleBold: 'bold', wrap: 'wrapped' };
  var THINGS = { hasImage: 'a picture', hasShape: 'a shape', hasChart: 'a chart', hasSmartArt: 'SmartArt', hasLink: 'a link', hasTextBox: 'a text box',
    hasWordArt: 'WordArt', hasEquation: 'an equation', hasSymbol: 'a symbol', hasTOC: 'a table of contents', coverPage: 'a cover page',
    pageNumbers: 'page numbers', hasTable: 'a table', hasVideo: 'a video', watermark: 'a watermark', pageColor: 'a page colour',
    header: 'a header', footer: 'a footer', slideNumbers: 'slide numbers', bgStyle: 'a formatted background' };
  var COUNTS = { tables: 'table', comments: 'comment', pageBreaks: 'page break', footnotes: 'footnote', sections: 'section' };
  var COLOUR = { '#1b1b1b': 'Automatic', '#c00000': 'Red', '#2b579a': 'Blue', '#1f7a3d': 'Green', '#ffffff': 'White' };
  var PROP = { align: 'aligned', style: 'style', font: 'font', size: 'font size', color: 'text colour', list: 'list', indent: 'indent',
    lineSpacing: 'line spacing', highlight: 'highlight', shading: 'shading', layout: 'layout', transition: 'transition', animation: 'animation' };
  var NAMED = { margins: 'Page margins are ', orientation: 'Page orientation is ', pageSize: 'Page size is ', columns: 'Number of columns is ',
    theme: 'The design theme is ', variant: 'The theme variant is ', slideSize: 'Slide size is ' };

  function rule(op, v, label) { return { op: op, v: v, label: label }; }

  function counted(n, noun, was) {
    function s(x) { return x + ' ' + noun + (x === 1 ? '' : 's'); }
    return n > (was || 0) ? [rule('min', n, 'At least ' + s(n)), rule('is', n, 'Exactly ' + s(n))] : [rule('is', n, 'Exactly ' + s(n))];
  }

  function textual(subject, v) {
    if (!D.norm(v)) return [rule('is', '', subject + ' is empty')];
    return [rule('is', v, subject + ' says ' + quote(v)), rule('contains', v, subject + ' includes ' + quote(v)), rule('some', null, subject + (/notes/.test(subject) ? ' have' : ' has') + ' any text')];
  }

  /* "some" counts a plain yes/no as an answer either way, so those are compared exactly */
  function present(v, label) { return v === true ? rule('is', true, label) : rule('some', null, label); }

  function look(subject, prop, v) {
    if (LOOK[prop]) return [rule('is', v, subject + (v ? ' is ' : ' is not ') + LOOK[prop])];
    if (THINGS[prop]) return [v ? present(v, subject + ' has ' + THINGS[prop]) : rule('is', v, subject + ' no longer has ' + THINGS[prop])];
    if (prop === 'list') return [rule('is', v, v ? subject + ' is in a ' + (v === 'bullet' ? 'bulleted' : 'numbered') + ' list' : subject + ' is not in a list')];
    if (prop === 'align') return [rule('is', v, subject + ' is aligned ' + (v === 'center' ? 'to the centre' : v))];
    if (!PROP[prop]) return null;
    return [rule('is', v, subject + ': ' + PROP[prop] + ' is ' + (COLOUR[v] || (v === null ? 'none' : v)))];
  }

  /* Ways to word one changed fact, most likely first. null: not worth offering. */
  function options(k, was, now, before, after) {
    var i = k.indexOf(':'), kind = i === -1 ? k : k.slice(0, i), rest = i === -1 ? '' : k.slice(i + 1), m, sub, prop;

    if (kind === 'path') {
      if (now === undefined) return [rule('gone', null, base(rest) + ' is no longer in ' + where(parent(rest)))];
      return [rule('exact', now, (now === 'dir' ? 'Folder ' : '') + base(rest) + ' is in ' + where(parent(rest)))];
    }
    if (kind === 'text') {
      if (now === undefined || (was === undefined && !D.norm(now))) return null;
      return textual(base(rest), now);
    }
    if (kind === 'set') {
      if (rest === 'wifi') return now ? [rule('is', now, 'Connected to the ' + now + ' network')] : [rule('is', null, 'Disconnected from Wi-Fi')];
      if (typeof now === 'number') {
        return [rule('is', now, SET[rest] + ' is exactly ' + now),
          now < was ? rule('max', now, SET[rest] + ' is ' + now + ' or less') : rule('min', now, SET[rest] + ' is ' + now + ' or more')];
      }
      if (typeof now === 'boolean') return [rule('is', now, SET[rest] + ' is ' + (now ? 'on' : 'off'))];
      return SET[rest] ? [rule('is', now, SET[rest] + ' is ' + (WALL[now] || now))] : null;
    }
    if (kind === 'win') return [rule('is', now, APP[rest] + ' is ' + now)];
    if (kind === 'at') return now === undefined ? null : [rule('is', now, 'File Explorer is showing ' + (now === 'home' ? 'Home' : where(now)))];
    if (k === 'front') return now ? [rule('is', now, APP[now] + ' is the window in front')] : null;
    if (k === 'power') return POWER[now] ? [rule('is', now, POWER[now])] : null;

    if ((m = kind.match(/^p(\d+)$/)) || (m = kind.match(/^s(\d+)$/))) {
      var slide = kind.charAt(0) === 's', known = before[kind + ':' + (slide ? 'title' : 'text')];
      sub = (slide ? 'Slide ' : 'Line ') + m[1] + (D.norm(known) ? ' (' + quote(known, 22) + ')' : '');
      if (now === undefined) return null;                      /* the count says it */
      if (was === undefined && (!now || now === 'None' || ['font', 'size', 'color', 'align', 'layout', 'style', 'lineSpacing'].indexOf(rest) !== -1)) return null;
      if (rest === 'text') return textual(sub, now);
      if (slide && rest === 'title') return textual('The title of slide ' + m[1], now);
      if (slide && rest === 'body') return textual('The text of slide ' + m[1], now);
      if (rest === 'notes') return textual('The speaker notes of slide ' + m[1], now).reverse();
      return look(sub, rest, now);
    }
    if (kind === 'doc' || kind === 'deck') {
      sub = kind === 'doc' ? 'The document' : 'The presentation';
      if (rest === 'spellChecked') return now ? [rule('is', true, 'The spelling check has been run')] : null;
      if (rest === 'trackChanges') return [rule('is', now, 'Track Changes is ' + (now ? 'on' : 'off'))];
      if (rest === 'slideshow') return now ? [rule('is', true, 'The slide show has been started')] : null;
      if (COUNTS[rest]) return counted(now, COUNTS[rest], was);
      if (THINGS[rest]) return look(sub, rest, now);
      if (!NAMED[rest]) return null;
      var opts = [rule('is', now, NAMED[rest] + (now === null ? 'none' : now))];
      return opts;
    }
    if (k === 'slides') return counted(now, 'slide', was);
    if (k === 'charts') return counted(now, 'chart', was);
    if (k === 'drafts') return now > was ? counted(now, 'saved draft', was) : null;

    if (kind === 'cell') {
      if (now === undefined) return [rule('gone', null, 'Cell ' + rest + ' is empty')];
      return [rule('is', now, 'Cell ' + rest + ' shows ' + quote(now)), rule('some', null, 'Cell ' + rest + ' is filled in')];
    }
    if (kind === 'fx') {
      if (now === undefined) return null;
      if (now === 'FORMULA') return [rule('formula', null, 'Cell ' + rest + ' uses a formula')];
      return [rule('is', now, 'Cell ' + rest + ' uses ' + now), rule('formula', null, 'Cell ' + rest + ' uses any formula')];
    }
    if (kind === 'fmt') {
      m = rest.split(':'); prop = m[1]; sub = 'Cell ' + m[0];
      if (now === undefined) return [rule('gone', null, sub + ': ' + prop + ' removed')];
      if (prop === 'numFmt') return [rule('is', now, sub + ' has the ' + now + ' number format')];
      if (prop === 'decimals') return [rule('is', now, sub + ' shows ' + now + ' decimal places')];
      if (prop === 'border' || prop === 'fill') return [rule('some', null, sub + ' has a ' + (prop === 'fill' ? 'fill colour' : 'border'))];
      return look(sub, prop, now) || [rule('is', now, sub + ': ' + prop + ' is ' + now)];
    }
    if (k === 'sorted') return now ? [rule('is', now, 'Sorted by column ' + now.replace(' ', ', '))] : null;
    if (k === 'filter') return now ? [rule('is', now, 'Filtered to show only ' + quote(now)), rule('some', null, 'A filter is applied')] : [rule('is', '', 'The filter is removed')];
    if (k === 'sheetCount') return counted(now, 'worksheet', was);
    if (kind === 'sheet') {
      sub = { asTable: 'The data is formatted as a table', hasImage: 'The sheet has a picture', frozen: 'Panes are frozen', printArea: 'A print area is set' }[rest];
      return now ? [present(now, sub)] : null;
    }

    if (k === 'tabs') return counted(now, 'open tab', was);
    if (k === 'page') return [rule('is', now, 'The page on screen is ' + (now === 'start.digilit' ? 'the new-tab page' : now))];
    if (k === 'cleared') return now ? [rule('is', true, 'Browsing history has been cleared')] : null;

    if (kind === 'msg') {
      if (now === undefined) return null;
      return [rule('is', now, 'Message ' + rest + ' is in ' + (FOLDER[now] || now))];
    }
    if (k === 'saved') return now ? [rule('is', true, 'The file is saved')] : null;
    if (k === 'printed') return now ? [rule('is', true, 'The file has been printed')] : null;
    if (k === 'fileName') return [rule('is', now, 'The file is named ' + quote(now))];
    return null;
  }

  /* Things that happen on the way to a result. Offered, but not ticked. */
  function incidental(k, before, after) {
    if (/^(win|at|front|page|fileName|visited)/.test(k)) return true;
    if (/^cell:/.test(k)) return before.sorted !== after.sorted;
    if (/^text:/.test(k)) return before[k] === undefined;
    if (k === 'search') return true;
    return k === 'saved';
  }

  function newOnes(was, now) {
    was = list(was);
    return list(now).filter(function (x, i, a) { return was.indexOf(x) === -1 && a.indexOf(x) === i; });
  }

  /* -> [{ k, on, options: [{ op, v, label }] }], likeliest first */
  function changes(env, before, after, setup) {
    var out = [];
    function add(k, opts, on) {
      /* a rule already true at the start would give marks for doing nothing */
      opts = (opts || []).filter(function (o) { var r = { k: k, op: o.op, v: o.v }; return test(r, after) && !test(r, before); });
      if (opts.length) out.push({ k: k, on: on, options: opts });
    }

    Object.keys(Object.assign({}, before, after)).forEach(function (k) {
      if (Array.isArray(after[k]) || same(before[k], after[k])) return;
      /* what is inside a folder that arrived or left whole goes without saying */
      if (/^(path|text):/.test(k)) {
        var up = 'path:' + parent(k.slice(5));
        if (up !== 'path:/' && (before[up] === undefined) !== (after[up] === undefined) && (before[k] === undefined || after[k] === undefined)) {
          var sib = Object.keys(before).some(function (b) { return /^path:/.test(b) && before[b] === 'dir' && base(b) === base(up) && after[b] === undefined; });
          if (sib || after[up] === undefined) return;
        }
      }
      var opts = options(k, before[k], after[k], before, after);
      if (opts && /^msg:/.test(k)) {
        var m = list(setup && setup.messages).filter(function (x) { return String(x.id) === k.slice(4); })[0];
        if (m) opts.forEach(function (o) { o.label = o.label.replace(/^Message \d+/, 'Message ' + quote(m.subject || '(no subject)')); });
      }
      add(k, opts, !incidental(k, before, after));
    });

    newOnes(before.bin, after.bin).forEach(function (n) { add('bin', [rule('has', n, n + ' is in the Recycle Bin')], false); });
    newOnes(before.sheets, after.sheets).forEach(function (n) { add('sheets', [rule('has', n, 'There is a worksheet named ' + quote(n))], true); });
    newOnes(before.bookmarks, after.bookmarks).forEach(function (u) { add('bookmarks', [rule('has', u, u + ' is bookmarked')], true); });
    newOnes(after.bookmarks, before.bookmarks).forEach(function (u) { add('bookmarks', [rule('hasnt', u, u + ' is no longer bookmarked')], true); });
    newOnes(before.visited, after.visited).forEach(function (u) { add('visited', [rule('has', u, 'Opened ' + u)], u !== 'findit.example'); });
    /* searching fires on every keystroke: only the last one is what was meant */
    var q = list(after.search).filter(function (s) { return D.norm(s); }).pop();
    if (q && list(after.search).length > list(before.search).length) add('search', [rule('searched', q, 'Searched for ' + quote(q))], env === 'os');

    list(after.sent).slice(list(before.sent).length).forEach(function (m) {
      var to = m.to.concat(m.to.length ? [] : ['nobody']).join(', ');
      if (!m.to.length) return;
      function sent(extra, label, on) { add('sent', [rule('sent', Object.assign({ to: m.to }, extra), label)], on); }
      sent({}, 'An email is sent to ' + to, true);
      if (m.mode === 'reply' || m.mode === 'replyall') sent({ mode: m.mode }, 'It is sent with Reply' + (m.mode === 'replyall' ? ' all' : ''), true);
      if (m.mode === 'forward') sent({ mode: 'forward' }, 'It is sent with Forward', true);
      if (list(m.cc).length) sent({ cc: m.cc }, 'It copies in (Cc) ' + m.cc.join(', '), true);
      if (list(m.bcc).length) sent({ bcc: m.bcc }, 'It blind-copies (Bcc) ' + m.bcc.join(', '), true);
      if (D.norm(m.subject)) sent({ subject: m.subject }, 'Its subject is ' + quote(m.subject), m.mode === 'new');
      if (D.norm(m.body)) sent({ body: true }, 'It has a message in the body', m.mode !== 'forward');
      m.files.forEach(function (n) { sent({ files: [n] }, n + ' is attached to it', m.mode !== 'forward'); });
    });
    return out.sort(function (a, b) { return (b.on ? 1 : 0) - (a.on ? 1 : 0); });
  }

  /* Things true all along that the trainer may insist stay true. */
  function keeps(env, before, after, setup) {
    var out = [];
    function add(k, op, v, label) {
      var r = { k: k, op: op, v: v, label: label, must: true };
      if (test(r, before) && test(r, after)) out.push(r);
    }
    var arrived = {};
    Object.keys(after).forEach(function (k) { if (/^path:/.test(k) && before[k] === undefined) arrived[base(k)] = true; });
    Object.keys(before).forEach(function (k) {
      if (/^path:/.test(k) && arrived[base(k)]) add(k, 'exact', before[k], 'The original ' + base(k) + ' is still in ' + where(parent(k.slice(5))));
    });
    if (env === 'browser') {
      ['rvnp-admissions-apply.cheapforms.net', 'news.example/health-claim'].concat(list(setup && setup.pages)
        .filter(function (p) { return p.unsafe || p.ad; }).map(function (p) { return p.url; }))
        .forEach(function (u) {
          add('visited', 'hasnt', u, 'Never opened ' + u);
          add('bookmarks', 'hasnt', u, 'Did not bookmark ' + u);
        });
    }
    if (env === 'mail' && Object.keys(before).some(function (k) { return /^msg:/.test(k) && !same(before[k], after[k]); })) {
      list(setup && setup.messages).forEach(function (m) {
        add('msg:' + m.id, 'is', before['msg:' + m.id], 'Message ' + quote(m.subject || '(no subject)') + ' is left in ' + (FOLDER[m.folder] || m.folder));
      });
    }
    return out;
  }

  /* ---------------- public ---------------- */

  D.simkit = {
    envs: Object.keys(ENV),
    name: function (env) { return ENV[env].name; },
    capture: function (env, state, was) { return ENV[env].capture(state, was); },
    create: function (env, host, json) {
      json = json || {};
      var e = ENV[env];
      var inst = D.sims[env].create(host, e.start ? e.start(json) : copy(json));
      e.ready(inst, json);
      return inst;
    },
    facts: function (env, state) { var f = {}; ENV[env].facts(state, f); return f; },
    changes: changes, keeps: keeps, test: test, mark: mark
  };

})(window.DIGILIT);
