/* Keeps the trainer app working with no internet once it has been opened online.
   Online: always the newest files. Offline or on a dead lab network: the saved copy.
   A file added to trainer/index.html or loaded by trainer.js must be added here too. */
var CACHE = 'digilit-trainer-7';
var FILES = ['./', 'index.html', 'trainer.css', 'trainer.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'create.js', 'bank.js', 'extra.js', 'tutorials.js', '../css/app.css', '../css/simulators.css', '../css/results.css', '../custom/modules.js',
  'resources/library.js', 'resources/page.css', 'resources/ms-computers.html', 'resources/ms-internet.html', 'resources/ms-communicate.html',
  'resources/ms-safety.html', 'resources/ms-office.html', 'resources/ms-collaborate.html', 'resources/dct-literacy.html',
  'resources/dct-citizenship.html', 'resources/dct-evaluate.html', 'resources/dct-conversation.html',
  '../js/vfs.js', '../js/sim-os.js', '../js/sim-browser.js', '../js/sim-mail.js', '../js/sim-office.js',
  '../js/simkit.js', '../js/items.js', '../js/custom.js',
  '../js/core.js', '../js/modules.js', '../js/record.js', '../js/results.js', '../js/jsqr.js',
  '../banks/bcs.js', '../banks/win10.js', '../banks/win11.js', '../banks/connect.js', '../banks/word.js',
  '../banks/excel.js', '../banks/ppt.js', '../banks/datainfo.js', '../banks/net.js', '../banks/infolit.js',
  '../banks/email.js', '../banks/collab.js', '../banks/clouddocs.js', '../banks/social.js', '../banks/distlearn.js',
  '../banks/cyberlaw.js', '../banks/cybersafe.js', '../banks/footprint.js', '../banks/onlinejobs.js',
  '../banks/jobentry.js', '../banks/career.js', '../banks/payments.js', '../banks/telehealth.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('digilit-trainer-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  var fresh = fetch(e.request).then(function (res) {
    if (res.ok) {
      var copy = res.clone();
      e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(e.request, copy); }));
    }
    return res;
  });
  var saved = function () { return caches.match(e.request, { ignoreSearch: true }); };
  var slow = new Promise(function (resolve) { setTimeout(resolve, 3000); }).then(saved);
  e.respondWith(
    Promise.race([fresh, slow.then(function (hit) { return hit || fresh; })])
      .catch(function (err) { return saved().then(function (hit) { if (hit) return hit; throw err; }); })
  );
});
