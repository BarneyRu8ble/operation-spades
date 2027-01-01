'use strict';
// Builds one self-contained page that runs the real server code inside the browser (solo play).
const fs = require('fs');
const read = f => fs.readFileSync(`${__dirname}/${f}`, 'utf8');
const safe = js => js.replace(/<\/script/gi, '<\\/script');

const shim = `
(() => {
  const modules = {};
  const rand = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const nodeCrypto = {
    randomInt: rand,
    randomBytes: n => ({ toString: () => Array.from({ length: n }, () => rand(256).toString(16).padStart(2, '0')).join('') }),
  };
  const run = (source, require) => {
    const module = { exports: {} };
    new Function('require', 'module', 'process', '__dirname', 'setInterval', source)(require, module, { env: {} }, '',
      (fn, ms) => { window.setInterval(fn, ms); return { unref() {} }; });
    return module.exports;
  };
  modules.game = run(GAME_SOURCE, () => nodeCrypto);
  let server;
  const saved = {
    readFileSync: key => localStorage.getItem(key),
    writeFileSync: (key, text) => localStorage.setItem(key, text),
  };
  run(SERVER_SOURCE + ';require("expose")({ join, action, events, tables, createClan, clanList, setClan, statsFor });', name => ({
    crypto: nodeCrypto, './game': modules.game, fs: saved, path: { join: (_, file) => file.replace('.json', '') },
    http: { createServer: () => ({ listen() {} }) },
    expose: api => { server = api; },
  })[name]);

  const lobbies = () => [...server.tables.values()].map(t => ({
    id: t.id, name: t.name, blurb: t.blurb, playing: t.game.phase !== 'waiting',
    seats: t.seats.map(s => s && { name: s.name, avatar: s.avatar, bot: s.bot }),
  }));
  window.fetch = async (url, options) => {
    const body = options && options.body ? JSON.parse(options.body) : null;
    const calls = { '/api/lobbies': lobbies, '/api/clans': () => server.clanList(body), '/api/member': () => server.setClan(body), '/api/join': () => server.join(body), '/api/action': () => server.action(body), '/api/clan': () => server.createClan(body), '/api/stats': () => server.statsFor(body) };
    const out = calls[url]();
    return { json: async () => JSON.parse(JSON.stringify(out)) };
  };
  window.EventSource = class {
    static CLOSED = 2;
    constructor(url) {
      this.readyState = 1; this.listeners = {}; this.closers = [];
      const res = {
        writeHead() {},
        write: text => this.deliver(text), end: text => text && this.deliver(text),
      };
      this.res = res;
      setTimeout(() => server.events({ on: (_, fn) => this.closers.push(fn) }, res, new URL(url, 'http://solo')));
    }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    deliver(text) {
      setTimeout(() => {
        if (this.readyState === 2) return;
        if (text.startsWith('data: ') && this.onmessage) this.onmessage({ data: text.slice(6) });
        else if (text.startsWith('event: gone') && this.listeners.gone) this.listeners.gone();
      });
    }
    close() { this.readyState = 2; this.closers.forEach(fn => fn()); }
  };
  window.SOLO = true;
  // A fresh page has no saved seat, and a ready call sign means one click to play.
  try { sessionStorage.removeItem('session'); if (!localStorage.getItem('callsign')) localStorage.setItem('callsign', 'Player'); } catch {}
})();`;

let page = read('public/index.html');
for (const name of ['art', 'scene3d', 'lay', 'idle', 'scenery', 'rooms', 'world', 'voice', 'sound', 'music', 'settings', 'friends', 'holding']) {
  page = page.replace(`<script src="/${name}.js"></script>`, () => `<script>\n${safe(read(`public/${name}.js`))}\n</script>`);
}
const inject = `<script>\n${safe(shim
  .replace('GAME_SOURCE', () => JSON.stringify(read('game.js')))
  .replace('SERVER_SOURCE', () => JSON.stringify(read('server.js'))))}\n</script>\n`;
page = page.replace('<script>\nconst $ =', () => inject + '<script>\nconst $ =');
page = page.replace('<div class="screen">', () => '<p class="hint">Solo play: the other seats are computer players. Press Autoplay to start.</p>\n    <div class="screen">');
if (!page.includes('Solo play') || !page.includes('SERVER_SOURCE') && !page.includes('const modules')) throw new Error('build failed');
fs.writeFileSync(`${__dirname}/Play Operation Spades.html`, page);
// The hosted copy gets its document wrapper from the host.
fs.writeFileSync('/tmp/operation-spades-solo.html', page.replace(/<!doctype html>|<\/?html[^>]*>|<\/?head>|<\/?body>|<meta [^>]*>/gi, ''));
console.log('built', page.length);
