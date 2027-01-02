'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const G = require('./game');

const PORT = process.env.PORT || 3000;
const FAST = Number(process.env.SPEED || 1); // tests set this above 1 to shorten pauses
const BOT_DELAY = 1300 / FAST;  // a computer player's bid
const PLAY_DELAY = 2300 / FAST; // and card: long enough to see each one go down and think about it
const TRICK_DELAY = 2600 / FAST;
const LAST_CALL = 6000 / FAST; // the last trick lies longer when a renege can still be called
const HAND_DELAY = 9000 / FAST;
const AWAY_LIMIT = 45000 / FAST;   // then the computer covers your turn
const EMPTY_LIMIT = 600000 / FAST; // then an abandoned table resets

const LOBBIES = [
  ['easy', 'Easy Company', 'Army paratroopers, 506th PIR, WWII'],
  ['tuskegee', 'Tuskegee Airmen', '332nd Fighter Group, Army Air Forces, WWII'],
  ['hellfighters', 'Harlem Hellfighters', '369th Infantry Regiment, WWI'],
  ['442nd', 'Go For Broke', '442nd Regimental Combat Team, WWII'],
  ['sixtripleeight', 'Six Triple Eight', "6888th Postal Battalion, Women's Army Corps"],
  ['bigredone', 'Big Red One', '1st Infantry Division'],
  ['tenthmountain', '10th Mountain', 'Army mountain troops'],
  ['devildogs', 'Devil Dogs', 'U.S. Marines, Belleau Wood, 1918'],
  ['blacksheep', 'Black Sheep Squadron', 'Marine Fighting Squadron 214, WWII'],
  ['jollyrogers', 'Jolly Rogers', 'Navy fighter squadron'],
  ['seabees', 'Seabees', 'Navy Construction Battalions'],
  ['greenland', 'Greenland Patrol', 'U.S. Coast Guard, WWII'],
];
const BOT_NAMES = ['Sarge (computer)', 'Doc (computer)', 'SPC Olson (computer)', 'Chief (computer)'];

// Voice chat: browsers find each other through these. Set ICE_SERVERS to add a TURN relay.
let ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];
try { if (process.env.ICE_SERVERS) ICE_SERVERS = JSON.parse(process.env.ICE_SERVERS); } catch { console.error('ICE_SERVERS is not valid JSON.'); }
let voiceSeq = 0;

const AVATARS = 12; // must match AVATARS in public/art.js
const face = v => (Number.isInteger(v) && v >= 0 && v < AVATARS ? v : 0);

const tables = new Map(LOBBIES.map(([id, name, blurb]) => [id, {
  id, name, blurb, seats: [null, null, null, null], game: G.newGame(), rules: G.cleanRules(), chat: [], timer: null, emptySince: null,
}]));

const humans = t => t.seats.filter(s => s && !s.bot);
// Whoever has sat here longest sets the house rules, between games. When they go, it passes to the next.
const hostOf = t => t.seats.indexOf(humans(t).sort((a, b) => a.since - b.since)[0]);
let sittings = 0;
const connected = s => s && !s.bot && s.streams.size > 0;
const BOT_FACES = [7, 8, 9, 11];
const BOT_WEARS = { 2: 12 }; // SPC Olson has a uniform of his own, which players cannot pick (the last of PEOPLE in public/art.js)
// Where everything is kept. Set DATA_DIR to a folder that lasts, such as a disk, on a host that wipes its files.
const DATA_DIR = process.env.DATA_DIR || __dirname;
// Clans and their rosters are saved to a small file so they survive a restart.
const CLANS_FILE = process.env.CLANS_FILE || path.join(DATA_DIR, 'clans.json');
const clans = new Map();
try { for (const c of JSON.parse(fs.readFileSync(CLANS_FILE, 'utf8'))) clans.set(c.tag, { ...c, members: c.members || {} }); } catch {}
const ranked = () => [...clans.values()].sort((a, b) => b.wins - a.wins || a.losses - b.losses || a.tag.localeCompare(b.tag));
function saveClans() {
  try { fs.writeFileSync(CLANS_FILE, JSON.stringify(ranked())); } catch (e) { console.error('Could not save clans:', e.message); }
}
const clanOf = pid => (PID.test(pid) ? ranked().find(c => Object.hasOwn(c.members, pid)) : undefined);
// What players see: call signs only. Player IDs never leave the server.
// Keeps a member's roster entry in step with their current call sign.
function rename(pid, callsign) {
  const who = cleanName(callsign);
  const clan = clanOf(pid);
  if (!clan || !who || /\(computer\)/i.test(who) || clan.members[pid] === who) return;
  clan.members[pid] = who;
  saveClans();
}
const listFor = pid => ranked().map(({ tag, name, wins, losses, members }) => ({
  tag, name, wins, losses,
  // Highest rank first.
  roster: Object.entries(members)
    .map(([id, who]) => ({ name: who, rank: rankOf(id), you: id === pid, xp: xpOf(stats.get(id)) }))
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name))
    .map(({ name, rank, you }) => ({ name, rank, you })),
}));
function clanList({ pid, callsign } = {}) {
  rename(pid, callsign);
  return listFor(pid);
}
// Puts a player in one clan, or in none when tag is empty.
function setClan({ pid, tag, callsign }) {
  if (!PID.test(pid)) return { error: 'Your browser did not send a player ID. Refresh and try again.' };
  const next = tag ? clans.get(tag) : null;
  const who = cleanName(callsign);
  if (tag && !next) return { error: 'That unit no longer exists.' };
  if (next && !who) return { error: 'Enter a call sign first.' };
  if (next && !Object.hasOwn(next.members, pid) && Object.keys(next.members).length >= 100) return { error: 'That unit is full.' };
  for (const c of clans.values()) delete c.members[pid];
  if (next) next.members[pid] = who;
  saveClans();
  return { tag: next ? next.tag : null };
}

function createClan({ tag, name, pid, callsign }) {
  tag = String(tag || '').trim().toUpperCase();
  name = cleanName(name);
  if (!/^(?=.*[A-Z0-9])[A-Z0-9\/\\-]{2,4}$/.test(tag)) return { error: 'A unit tag is 2 to 4 characters: letters, numbers, dashes or slashes.' };
  if (!name) return { error: 'Give your unit a name.' };
  if (clans.has(tag)) return { error: 'That tag is taken. Join it from the list or pick another.' };
  if (clans.size >= 200) return { error: 'The unit list is full.' };
  if (!PID.test(pid) || !cleanName(callsign)) return { error: 'Enter a call sign first.' };
  clans.set(tag, { tag, name, wins: 0, losses: 0, members: {} });
  return setClan({ pid, tag, callsign });
}
// Player stats, keyed by a random ID each browser keeps. No accounts or passwords.
const STATS_FILE = process.env.STATS_FILE || path.join(DATA_DIR, 'stats.json');
const stats = new Map();
try { for (const [id, s] of JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'))) stats.set(id, s); } catch {}
const PID = /^[a-f0-9]{32}$/;
const blank = () => ({ games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, left: 0, hands: 0, tricks: 0, bids: 0, bidsMade: 0, nils: 0, nilsMade: 0 });
// US Army ranks, earned with experience points: [short, title, points needed].
const RANKS = [
  ['PVT', 'Private', 0], ['PV2', 'Private Second Class', 100], ['PFC', 'Private First Class', 250], ['SPC', 'Specialist', 450],
  ['CPL', 'Corporal', 700], ['SGT', 'Sergeant', 1000], ['SSG', 'Staff Sergeant', 1400], ['SFC', 'Sergeant First Class', 1900],
  ['MSG', 'Master Sergeant', 2500], ['1SG', 'First Sergeant', 3200], ['SGM', 'Sergeant Major', 4000],
  ['2LT', 'Second Lieutenant', 5000], ['1LT', 'First Lieutenant', 6200], ['CPT', 'Captain', 7600], ['MAJ', 'Major', 9200],
  ['LTC', 'Lieutenant Colonel', 11000], ['COL', 'Colonel', 13000], ['BG', 'Brigadier General', 15500],
  ['MG', 'Major General', 18500], ['LTG', 'Lieutenant General', 22000], ['GEN', 'General', 26000],
];
// Worked out from saved stats, so earlier games count and there is nothing extra to store.
const xpOf = s => (s ? Math.floor(s.hands * 2.5 + s.wins * 25 + s.nilsMade * 5) : 0);
const levelOf = xp => RANKS.findLastIndex(r => xp >= r[2]);
const rankOf = pid => RANKS[levelOf(xpOf(stats.get(pid)))][0];
function statsFor({ pid }) {
  const s = { ...blank(), ...stats.get(pid) };
  const xp = xpOf(s), level = levelOf(xp), next = RANKS[level + 1];
  return { ...s, xp, floor: RANKS[level][2], rank: RANKS[level][0], title: RANKS[level][1], next: next ? { title: next[1], need: next[2] - xp } : null };
}
function saveStats() {
  try { fs.writeFileSync(STATS_FILE, JSON.stringify([...stats])); } catch (e) { console.error('Could not save stats:', e.message); }
}
function mine(pid) {
  if (!pid || (!stats.has(pid) && stats.size >= 20000)) return null;
  if (!stats.has(pid)) stats.set(pid, blank());
  return stats.get(pid);
}
// Counts each scored hand once, and the game when that hand ends it.
function tally(t) {
  const g = t.game;
  if (!g.summary || g.tallied === g.summary) return;
  g.tallied = g.summary;
  t.seats.forEach((s, i) => {
    const m = s && !s.bot && mine(s.pid);
    if (!m) return;
    const before = levelOf(xpOf(m));
    // Runs after the hand (and any win) has been added up, on every way out below.
    const promote = () => {
      const after = levelOf(xpOf(m));
      if (after > before) say(t, null, `${s.name} was promoted to ${RANKS[after][1]}.`);
    };
    m.hands++;
    m.tricks += g.tricks[i];
    if (g.bids[i] === 0) {
      m.nils++;
      if (!g.tricks[i] && !g.nilLost[i]) m.nilsMade++;
    } else {
      // Partners share a contract; a nil partner's tricks do not count toward it.
      const pair = [i, (i + 2) % 4].filter(n => g.bids[n] !== 0);
      m.bids++;
      if (pair.reduce((a, n) => a + g.tricks[n], g.moved[i % 2]) >= pair.reduce((a, n) => a + g.bids[n], 0)) m.bidsMade++;
    }
    if (g.phase !== 'gameover') return promote();
    m.games++;
    if (g.winner === i % 2) { m.wins++; m.bestStreak = Math.max(m.bestStreak, ++m.streak); }
    else { m.losses++; m.streak = 0; }
    promote();
  });
  saveStats();
}

// Friends. Each player has a short code to hand out; player IDs never leave the server. It takes both
// players to make a friendship, and only friends see whether you are online and where you are sitting.
const FRIENDS_FILE = process.env.FRIENDS_FILE || path.join(DATA_DIR, 'friends.json');
const people = new Map(); // player ID -> { code, name, friends, sent, asks, no }
const codes = new Map(); // friend code -> player ID
try { for (const [id, p] of JSON.parse(fs.readFileSync(FRIENDS_FILE, 'utf8'))) { people.set(id, p); codes.set(p.code, id); } } catch {}
function saveFriends() {
  try { fs.writeFileSync(FRIENDS_FILE, JSON.stringify([...people])); } catch (e) { console.error('Could not save friends:', e.message); }
}
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // none that look alike
const SEEN_FOR = 20000 / FAST; // a menu that has not checked in for this long is offline
const lastSeen = new Map(), adding = new Map();

function person(pid, callsign) {
  if (!PID.test(pid)) return null;
  let p = people.get(pid);
  const who = cleanName(callsign), named = who && !/\(computer\)/i.test(who);
  if (!p) {
    if (people.size >= 20000) return null;
    let code;
    do code = Array.from({ length: 8 }, () => CODE_LETTERS[crypto.randomInt(32)]).join(''); while (codes.has(code));
    p = { code, name: named ? who : '', friends: [], sent: [], asks: [], no: [] };
    people.set(pid, p);
    codes.set(code, pid);
    saveFriends();
  } else if (named && p.name !== who) {
    p.name = who;
    saveFriends();
  }
  return p;
}
const drop = (list, id) => { const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); };
function befriend(a, b) {
  for (const [id, other] of [[a, b], [b, a]]) {
    const p = people.get(id);
    for (const list of [p.sent, p.asks, p.no]) drop(list, other);
    if (!p.friends.includes(other)) p.friends.push(other);
  }
}
// Turns down further requests from someone, without telling them.
function hush(p, id) {
  drop(p.no, id);
  p.no = [...p.no, id].slice(-200);
}

// One change to your list. Returns what went wrong, if anything did.
function friendMove(pid, me, op, id) {
  const them = id ? people.get(id) : null;
  if (op === 'add') {
    const tries = adding.get(pid);
    if (!tries || Date.now() - tries.since > 60000) adding.set(pid, { since: Date.now(), n: 1 });
    else if (++tries.n > 10) return 'Slow down a moment.';
    if (!me.name) return 'Enter a call sign first.';
    if (!them) return 'No player has that friend code.';
    if (id === pid) return 'That is your own friend code.';
    if (me.friends.includes(id)) return 'You are already friends.';
    if (me.friends.length >= 100 || them.friends.length >= 100) return 'That friends list is full.';
    drop(me.no, id);
    if (them.sent.includes(pid)) return void befriend(pid, id); // you have both asked
    if (!me.sent.includes(id)) {
      if (me.sent.length >= 50) return 'Too many requests are waiting. Cancel some first.';
      me.sent.push(id);
    }
    if (!them.no.includes(pid) && !them.asks.includes(pid) && them.asks.length < 50) them.asks.push(pid);
    return;
  }
  if (!them) return 'That player is no longer on your list.';
  if (op === 'accept') {
    if (!me.asks.includes(id)) return 'That request is gone.';
    if (me.friends.length >= 100 || them.friends.length >= 100) return 'That friends list is full.';
    befriend(pid, id);
  } else if (op === 'decline') {
    if (!me.asks.includes(id)) return 'That request is gone.';
    drop(me.asks, id);
    hush(me, id);
  } else if (op === 'cancel') {
    drop(me.sent, id);
    drop(them.asks, pid);
  } else if (op === 'remove') {
    if (!me.friends.includes(id)) return 'That player is no longer on your list.';
    drop(me.friends, id);
    drop(them.friends, pid);
    hush(me, id);
  } else return 'Bad request.';
}

// The table a player is sitting and watching at, and which seats there are free to take.
function whereIs(pid) {
  for (const t of tables.values()) {
    const seat = t.seats.findIndex(s => s && !s.bot && s.pid === pid && connected(s));
    if (seat >= 0) return { lobby: t.id, room: t.name, seat, open: [0, 1, 2, 3].filter(i => !t.seats[i] || t.seats[i].bot) };
  }
  return null;
}

function friends({ pid, callsign, op = 'list', code, seat, lobby, token }) {
  const me = person(pid, callsign);
  if (!me) return { error: 'Your browser did not send a player ID. Refresh and try again.' };
  lastSeen.set(pid, Date.now());
  const { t } = lobby ? find(lobby, token) : {};
  if (op !== 'list') {
    let id;
    if (seat !== undefined) { // someone at your own table
      const s = t && Number.isInteger(seat) ? t.seats[seat] : null;
      if (!s || s.bot || !person(s.pid, s.name)) return { error: 'That player has left the table.' };
      id = s.pid;
    } else id = codes.get(String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
    const wrong = friendMove(pid, me, op, id);
    if (wrong) return { error: wrong };
    saveFriends();
  }
  const tag = id => ({ code: people.get(id).code, name: people.get(id).name || 'New player', rank: rankOf(id) });
  return {
    code: me.code,
    friends: me.friends.map(id => {
      const at = whereIs(id);
      return { ...tag(id), online: !!at || Date.now() - (lastSeen.get(id) || 0) < SEEN_FOR, at };
    }).sort((a, b) => b.online - a.online || a.name.localeCompare(b.name)),
    asks: me.asks.map(tag),
    sent: me.sent.map(tag),
    table: t ? t.seats.flatMap((s, i) => (!s || s.bot || !s.pid || s.pid === pid ? [] : [{
      seat: i, name: s.name, rank: rankOf(s.pid),
      state: me.friends.includes(s.pid) ? 'friend' : me.asks.includes(s.pid) ? 'asked' : me.sent.includes(s.pid) ? 'sent' : 'none',
    }])) : [],
  };
}

const shown = s => {
  const name = s.bot ? s.name : `${rankOf(s.pid)} ${s.name}`;
  return s.clan ? `[${s.clan}] ${name}` : name;
};

// A finished game counts once for each clan on a side; a clan playing itself counts for neither.
function record(t) {
  const g = t.game;
  tally(t);
  if (g.phase !== 'gameover' || g.recorded) return;
  g.recorded = true;
  const side = n => new Set(t.seats.filter((s, i) => s && !s.bot && s.clan && i % 2 === n).map(s => s.clan));
  const won = side(g.winner), lost = side(1 - g.winner);
  for (const tag of won) if (!lost.has(tag) && clans.has(tag)) clans.get(tag).wins++;
  for (const tag of lost) if (!won.has(tag) && clans.has(tag)) clans.get(tag).losses++;
  saveClans();
}

const botAt = i => ({ bot: true, name: BOT_NAMES[i], avatar: BOT_FACES[i], wears: BOT_WEARS[i] });
const say = (t, from, text) => { t.chat.push({ from, text }); t.chat = t.chat.slice(-40); };

// Free web hosts wipe their disk whenever they nap or restart. With SAVE_KEY set, every browser also keeps
// a sealed copy of its own record (stats, unit and friends) and hands it back, so nothing is lost. The seal
// is encryption: a player can neither read other people's IDs out of it nor raise their own numbers.
const KEY = process.env.SAVE_KEY ? crypto.createHash('sha256').update(process.env.SAVE_KEY).digest() : null;

function seal(pid) {
  if (!KEY || !PID.test(pid)) return undefined;
  const p = people.get(pid), c = clanOf(pid);
  const record = {
    pid, stats: stats.get(pid),
    clan: c && { tag: c.tag, name: c.name, wins: c.wins, losses: c.losses, me: c.members[pid] },
    me: p && { code: p.code, name: p.name, no: p.no.slice(-50), friends: p.friends.map(id => [id, people.get(id).code, people.get(id).name]) },
  };
  const iv = crypto.randomBytes(12), cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  return Buffer.concat([iv, cipher.update(JSON.stringify(record), 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64');
}

const newPerson = (code, name) => ({ code, name, friends: [], sent: [], asks: [], no: [] });

// Fills in whatever this server no longer remembers about a player. What it does remember wins.
function restore(pid, sealed) {
  if (!KEY || !PID.test(pid) || typeof sealed !== 'string') return;
  let record;
  try {
    const raw = Buffer.from(sealed, 'base64');
    const open = crypto.createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12));
    open.setAuthTag(raw.subarray(-16));
    record = JSON.parse(open.update(raw.subarray(12, -16), undefined, 'utf8') + open.final('utf8'));
  } catch { return; }
  if (record.pid !== pid) return;

  if (record.stats && !stats.has(pid)) {
    stats.set(pid, { ...blank(), ...record.stats });
    saveStats();
  }
  const unit = record.clan;
  if (unit && !clanOf(pid)) {
    if (!clans.has(unit.tag)) clans.set(unit.tag, { tag: unit.tag, name: unit.name, wins: 0, losses: 0, members: {} });
    const c = clans.get(unit.tag);
    if (c.name === unit.name) { // not somebody else's unit that has since taken the tag
      Object.assign(c, { wins: Math.max(c.wins, unit.wins), losses: Math.max(c.losses, unit.losses) });
      c.members[pid] = unit.me;
      saveClans();
    }
  }
  // Someone a friend has already brought back is only a placeholder until they return themselves.
  const me = record.me, known = people.get(pid);
  if (me && (!known || known.placeholder)) {
    const p = known || newPerson(me.code, me.name);
    delete p.placeholder;
    p.name = me.name || p.name;
    p.no = [...new Set([...p.no, ...me.no])];
    people.set(pid, p);
    codes.set(p.code, pid);
    for (const [id, code, name] of me.friends) {
      if (!people.has(id)) { people.set(id, { ...newPerson(code, name), placeholder: true }); codes.set(code, id); }
      if (!people.get(id).no.includes(pid)) befriend(pid, id);
    }
    // Anyone this player had removed or turned down stays off the list.
    for (const id of p.no) if (people.has(id)) { drop(p.friends, id); drop(people.get(id).friends, pid); }
    saveFriends();
  }
}

function view(t, seat) {
  const g = t.game;
  return {
    save: seal(t.seats[seat].pid), id: t.id, lobby: t.name, you: seat, phase: g.phase, turn: g.turn, dealer: g.dealer,
    seats: t.seats.map(s => s && { name: shown(s), avatar: s.avatar, wears: s.wears, bot: s.bot, away: !s.bot && !connected(s), voice: s.voice || 0, look: s.look }),
    hand: g.hands[seat],
    legal: g.phase === 'playing' && g.turn === seat ? G.legalCards(g, seat) : [],
    renege: g.phase === 'playing' && g.turn === seat ? G.renegeCards(g, seat) : [], // cards of your own that would break suit
    moved: g.moved, call: g.rules.renege && g.phase === 'playing' && !g.wrong[seat],
    cardsLeft: g.hands.map(h => h.length),
    bids: g.bids, tricks: g.tricks, trick: g.trick, spadesBroken: g.spadesBroken, rules: t.rules, host: hostOf(t),
    scores: g.scores, bags: g.bags, summary: g.summary, winner: g.winner, chat: t.chat,
  };
}

function broadcast(t) {
  t.seats.forEach((s, i) => {
    if (!s || s.bot) return;
    const msg = `data: ${JSON.stringify(view(t, i))}\n\n`;
    for (const res of s.streams) res.write(msg);
  });
}

function reset(t) {
  clearTimeout(t.timer);
  for (const s of humans(t)) for (const res of s.streams) res.end();
  Object.assign(t, { seats: [null, null, null, null], game: G.newGame(), rules: G.cleanRules(), chat: [], timer: null, emptySince: null });
}

// Someone at the table calls a renege, and everybody hears how it went.
function callOut(t, by, on) {
  const right = G.callRenege(t.game, by, on), [caller, called] = [by, on].map(i => t.seats[i] && shown(t.seats[i]).replace(/ \(computer\)$/, ''));
  if (right === null) return false;
  say(t, null, right ? `${caller} caught ${called} reneging. ${called}'s team gives up 3 tricks.`
    : `${caller} called a renege on ${called} and was wrong. ${caller}'s team gives up 3 tricks.`);
  return true;
}

// Decides what happens next without a human click, and schedules it.
function schedule(t) {
  clearTimeout(t.timer);
  t.timer = null;
  record(t);
  const g = t.game;
  const later = (ms, fn) => { t.timer = setTimeout(() => { fn(); schedule(t); broadcast(t); }, Math.max(ms, 10)); };
  if (!humans(t).length) return;

  if (g.phase === 'waiting') {
    if (t.seats.every(Boolean)) { g.rules = t.rules; G.deal(g); schedule(t); }
  } else if (g.phase === 'handover') {
    later(HAND_DELAY, () => G.deal(g));
  } else if (g.phase === 'playing' && G.botCall(g, t.seats.map(s => s.bot))) {
    later(BOT_DELAY, () => callOut(t, ...G.botCall(g, t.seats.map(s => s.bot))));
  } else if (g.phase === 'playing' && g.trick.length === 4) {
    later(g.rules.renege && !g.hands.some(h => h.length) ? LAST_CALL : TRICK_DELAY, () => G.resolveTrick(g));
  } else if (g.phase === 'bidding' || g.phase === 'playing') {
    // Pause everything while nobody is watching.
    if (!humans(t).some(connected)) return;
    const s = t.seats[g.turn];
    let wait = null;
    if (s.bot) wait = g.phase === 'playing' ? PLAY_DELAY : BOT_DELAY;
    else if (!connected(s)) wait = Math.max(s.awayAt + AWAY_LIMIT - Date.now(), g.phase === 'playing' ? PLAY_DELAY : BOT_DELAY); // covered at the same pace
    if (wait === null) return;
    later(wait, () => {
      if (g.phase === 'bidding') G.bid(g, g.turn, G.botBid(g, g.turn));
      else G.play(g, g.turn, G.botCard(g, g.turn));
    });
  }
}

const update = t => { schedule(t); broadcast(t); };

function cleanName(v) {
  return String(v || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, 16);
}

function find(lobby, token) {
  const t = tables.get(lobby);
  if (!t || typeof token !== 'string' || !token) return {};
  const seat = t.seats.findIndex(s => s && !s.bot && s.token === token);
  return seat < 0 ? {} : { t, seat };
}

// The seat a player still holds. After a lost connection or a closed window it stays theirs to come back to.
function heldBy(pid) {
  if (!PID.test(pid)) return undefined;
  return [...tables.values()].flatMap(t => t.seats.map((s, seat) => ({ t, seat, s }))).filter(h => h.s && !h.s.bot && h.s.pid === pid)
    .sort((a, b) => connected(a.s) - connected(b.s) || b.s.since - a.s.since)[0];
}
function heldSeat({ pid }) {
  const h = heldBy(pid);
  return { held: h ? { lobby: h.t.id, room: h.t.name, token: h.s.token, live: connected(h.s), playing: h.t.game.phase !== 'waiting', alone: !humans(h.t).some(s => s !== h.s && connected(s)) } : null };
}

// Names with a password, so a player can carry their rank, unit and friends to another browser. What it unlocks is the
// player ID everything is filed under. Only offered where files last: with SAVE_KEY set they do not, unless DATA_DIR says where.
const ACCOUNTS_FILE = process.env.ACCOUNTS_FILE || path.join(DATA_DIR, 'accounts.json');
const ACCOUNTS_ON = !process.env.SAVE_KEY || !!process.env.DATA_DIR;
const accounts = new Map(); // name in small letters -> { name, salt, hash, pid }
try { if (ACCOUNTS_ON) for (const a of JSON.parse(fs.readFileSync(ACCOUNTS_FILE, 'utf8'))) accounts.set(nameKey(a.name), a); } catch {}
function nameKey(name) { return cleanName(name).normalize('NFKC').toLowerCase().replace(/\s+/g, ' '); }
// The password itself is never kept, only a salted scrypt hash, which is slow to guess at.
let hashing = 0;
async function hashOf(password, salt) {
  hashing++;
  try {
    return await new Promise((done, fail) => crypto.scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? fail(e) : done(key))));
  } finally { hashing--; }
}
const misses = new Map(); // wrong passwords lately, by name and by name and address
const missed = key => { const m = misses.get(key); return m && Date.now() - m.since < 900000 ? m.count : 0; };
function miss(key) {
  if (misses.size > 5000) misses.clear();
  misses.set(key, missed(key) ? { ...misses.get(key), count: missed(key) + 1 } : { since: Date.now(), count: 1 });
}
async function account({ how, name, password, pid }, address) {
  if (!ACCOUNTS_ON) return { error: 'Names cannot be saved on this server yet.' };
  name = cleanName(name);
  const key = nameKey(name);
  if (!key) return { error: 'Enter a call sign first.' };
  if (typeof password !== 'string' || !password || password.length > 200) return { error: 'Enter your password.' };
  if (hashing >= 4) return { error: 'Busy right now. Try again in a moment.' };
  if (how === 'create') {
    const taken = { error: 'That name already has a password. Log in with it, or pick another name.' };
    if (!PID.test(pid)) return { error: 'Your browser did not send a player ID. Refresh and try again.' };
    if (/\(computer\)/i.test(name)) return { error: 'Pick a different call sign.' };
    if (password.length < 8) return { error: 'Use at least 8 characters for the password.' };
    if (accounts.has(key)) return taken;
    const own = [...accounts.values()].find(a => a.pid === pid);
    if (own) return { error: `This browser is already saved as ${own.name}.` };
    if (accounts.size >= 20000) return { error: 'No more names can be saved.' };
    const salt = crypto.randomBytes(16).toString('hex'), hash = (await hashOf(password, salt)).toString('hex');
    if (accounts.has(key)) return taken; // someone else was quicker
    accounts.set(key, { name, salt, hash, pid });
    try { fs.writeFileSync(ACCOUNTS_FILE + '.new', JSON.stringify([...accounts.values()]), { mode: 0o600 }); fs.renameSync(ACCOUNTS_FILE + '.new', ACCOUNTS_FILE); } catch (e) {
      accounts.delete(key);
      console.error('Could not save accounts:', e.message);
      return { error: 'The name could not be saved. Try again later.' };
    }
    rename(pid, name);
    return { pid, name };
  }
  if (how !== 'login') return { error: 'Bad request.' };
  const here = `${key} ${address}`;
  if (missed(here) >= 8 || missed(key) >= 40) return { error: 'Too many wrong passwords. Wait 15 minutes and try again.' };
  const a = accounts.get(key), hash = await hashOf(password, a ? a.salt : '00');
  if (!a || !crypto.timingSafeEqual(hash, Buffer.from(a.hash, 'hex'))) { miss(here); miss(key); return { error: 'Wrong name or password.' }; }
  return { pid: a.pid, name: a.name };
}

function join({ lobby, name, seat, avatar, pid, rules }) {
  const t = tables.get(lobby);
  if (!t) return { error: 'No such lobby.' };
  name = cleanName(name);
  if (!name) return { error: 'Enter a call sign first.' };
  if (/\(computer\)/i.test(name)) return { error: 'Pick a different call sign.' };
  const owner = accounts.get(nameKey(name));
  if (owner && owner.pid !== pid) return { error: 'That call sign has a password. Log in with it, or pick another.' };
  if (!Number.isInteger(seat) || seat < 0 || seat > 3) return { error: 'Pick a seat.' };
  const before = heldBy(pid);
  if (before && before.t === t && !connected(before.s)) return { token: before.s.token, seat: before.seat }; // back to your own seat, not a second one
  if (t.seats[seat] && !t.seats[seat].bot) return { error: 'That seat was just taken.' };
  // Sitting down somewhere else gives up a seat you had dropped out of.
  for (let h; (h = heldBy(pid)) && !connected(h.s);) { leave(h.t, h.seat); update(h.t); }
  if (!humans(t).length) t.rules = G.cleanRules(rules); // the first to sit brings their house rules
  const token = crypto.randomBytes(18).toString('hex');
  // Your clan comes from the saved roster, which also picks up a new call sign.
  const clan = clanOf(pid);
  rename(pid, name);
  t.seats[seat] = { token, pid: PID.test(pid) ? pid : null, name, clan: clan ? clan.tag : null, avatar: face(avatar), bot: false, streams: new Set(), awayAt: Date.now(), lastChat: 0, since: ++sittings };
  t.emptySince = null;
  say(t, null, `${shown(t.seats[seat])} sat down.`);
  update(t);
  return { token, seat };
}

function leave(t, seat) {
  const s = t.seats[seat];
  for (const res of s.streams) res.end();
  // Walking out of an unfinished game is noted and ends a winning streak.
  if (t.game.phase !== 'waiting' && t.game.phase !== 'gameover') {
    const m = mine(s.pid);
    if (m) { m.left++; m.streak = 0; saveStats(); }
  }
  say(t, null, `${shown(s)} left the table.`);
  t.seats[seat] = t.game.phase === 'waiting' ? null : botAt(seat);
  if (!humans(t).length) reset(t);
}

// Where a player is looking, [sideways, down], passed on to the rest of the table so their head can follow.
function gaze(t, seat, value) {
  const s = t.seats[seat];
  if (!Array.isArray(value) || value.length !== 2 || !value.every(Number.isFinite)) return { error: 'Bad request.' };
  s.look = [Math.max(-1.2, Math.min(1.2, value[0])), Math.max(-.7, Math.min(.6, value[1]))].map(v => Math.round(v * 100) / 100);
  if (Date.now() - (s.lookSince || 0) > 10000) Object.assign(s, { lookSince: Date.now(), looks: 0 });
  if (++s.looks > 120) return { ok: true }; // still remembered, just not passed on for a moment
  const msg = `event: look\ndata: ${JSON.stringify({ seat, look: s.look })}\n\n`;
  t.seats.forEach(other => { if (other && !other.bot && other !== s) for (const res of other.streams) res.write(msg); });
  return { ok: true };
}

function setRules(t, seat, value) {
  const s = t.seats[seat], rules = G.cleanRules(value);
  if (!['waiting', 'gameover'].includes(t.game.phase)) return { error: 'House rules can only be changed between games.' };
  if (hostOf(t) !== seat) return { error: 'The player who sat down first sets the house rules.' };
  if (JSON.stringify(rules) === JSON.stringify(t.rules)) return { ok: true };
  if (Date.now() - (s.lastRules || 0) < 700) return { error: 'Slow down a moment.' };
  s.lastRules = Date.now();
  t.rules = rules;
  say(t, null, `${shown(s)} changed the house rules.`);
  broadcast(t);
  return { ok: true };
}

// Passes a call setup message to one other player at the same table, and no one else.
function relay(t, seat, value) {
  const s = t.seats[seat];
  const { to, toId, kind, sdp } = value || {};
  const other = Number.isInteger(to) && to !== seat ? t.seats[to] : null;
  if (!s.voice || !other || other.bot || !other.voice || other.voice !== toId) return { error: 'That player is not in voice chat.' };
  if (!['offer', 'answer'].includes(kind) || typeof sdp !== 'string' || sdp.length > 16000) return { error: 'Bad request.' };
  if (Date.now() - (s.signalSince || 0) > 10000) Object.assign(s, { signalSince: Date.now(), signals: 0 });
  if (++s.signals > 30) return { error: 'Slow down a moment.' };
  const msg = `event: signal\ndata: ${JSON.stringify({ from: seat, fromId: s.voice, toId, kind, sdp })}\n\n`;
  for (const res of other.streams) res.write(msg);
  return { ok: true };
}

// What may be said in the table chat: swear all you like, but a message with a racial or ethnic slur in it is not sent.
// To block another word, add it to SLURS. Each also catches its plural, look-alike letters (numbers, stars, accents),
// stretched letters, and dots or spaces put between them. Only whole words count, so Japan, raccoon and spicy are fine.
// An underscore is where a space may go.
const SLURS = `beaner bohunk boong camel_jockey chinaman chinamen ching_chong chink chinky coolie coon dago darkie darky
  golliwog gook gyppo heeb honkey honkie honky injun jap jew_boy jigaboo jiggaboo jungle_bunny kaffir kike moon_cricket nig niglet
  nig_nog paki piccaninny pickaninny pikey polack porch_monkey rag_head redskin sand_monkey slant_eye slant_eyed spear_chucker
  spic spick squaw towel_head wetback wigger wog wop yid zipper_head`.split(/\s+/);
// Innocent uses of the same letters. At a Spades table the first matters most: many people write "renege" with an i.
const INNOCENT = [
  /\breni+g+(?:e|ed|er|ers|ing|in|s)?\b/g, /\bre[ -]ni+g+(?:ed|ing|s)?\b/g,
  /\bchinks? in (?:the|his|her|my|your|our|their|its) (?:\w+ )?(?:armou?r|defen[sc]es?|wall|fence|line)\b/g, /\bspick?[ -]?(?:and|&|n)[ -]?span\b/g,
  /\bmaine coons?\b/g, /\bcoon[ -]?(?:hounds?|dogs?|cats?|skins?|hunt(?:s|ers?|ing)?|cheese)\b/g, /\bhonky[ -]?tonks?\b/g,
  /\bdoo?[ -]wop\b/g, /\bwop[ -]bop\b/g, /\bkaffir limes?\b/g, /\bsquaw (?:valley|peak)\b/g, /\bredskin potato(?:es)?\b/g,
  /\bwashington redskins\b/g, /\b(?:in|to|near|san) dago\b/g, // sailors' and Marines' name for San Diego
];
const MARK = '[^\\p{L}\\p{N}\\s]{0,3}', EDGE = '[^\\p{L}\\p{N}]';
const LOOKS = { a: 'a4@*#', b: 'b8', e: 'e3*#', i: 'i1!|*#', o: 'o0*#', s: 's5$', t: 't7', u: 'u*#' }; // what else stands in for a letter
const spelled = word => [...word].map((c, i) => (c === '_' ? `${EDGE}{0,3}` : `[${i < word.length - 1 ? LOOKS[c] || c : (LOOKS[c] || c).replace(/[!|*#]/g, '')}]+`)).join(MARK); // a last ! or * just ends the sentence
const WHOLE = new RegExp(`(?:^|${EDGE})((?:${SLURS.map(spelled).join('|')})(?:${MARK}e?[s5$z])?)(?!\\p{L}|\\p{N})`, 'gu');
// The worst one is caught inside longer words too, though not in snigger or niggardly.
const I = '[i1!|ly*#._\\-]+', GG = `[g69]+${MARK}[g69]+`, END = `(?:[e3u*#]+${MARK}r|[a4@]+(?!r?d)|u+h|lets?(?!\\p{L}))`;
const WORST = [
  new RegExp(`(?:^|[^s])(n+${MARK}${I}${MARK}${GG}${MARK}${END})`, 'gu'),
  /(?:^|[^\p{L}\p{N}])(n[*#]{2,4}g?(?:a|er|r)(?:[sz]|h)?)(?!\p{L}|\p{N})/gu,
  new RegExp(`(?:^|${EDGE})(n${EDGE}{0,3}[i1!]${EDGE}{0,3}g${EDGE}{0,3}g${EDGE}{0,3}(?:e${EDGE}{0,3}r|a)(?:[sz]|h)?)(?!\\p{L}|\\p{N})`, 'gu'),
  /(?:^|[^\p{L}\p{N}])(n(?:[1!|]g[e3]r|ig3r)[sz]?)(?!\p{L}|\p{N})/gu,
];
// Letters of other alphabets that look like ours.
const TWINS = Object.fromEntries([...'аaеeоoрpсcуyхxіiѕsкkпnгrԁdјjԛqԝwαaεeιiκkοoρpηnυuıiɡgɩi'].map((c, i, all) => (i % 2 ? null : [c, all[i + 1]])).filter(Boolean));
function plain(text) {
  const letter = c => { // flag letters and letters in squares
    const n = c.codePointAt(0), at = [0x1f1e6, 0x1f130, 0x1f150, 0x1f170].find(k => n >= k && n < k + 26);
    return at ? String.fromCharCode(97 + n - at) : c;
  };
  return [...text].map(letter).join('').normalize('NFKD').replace(/[\p{M}\p{Cf}\u115f\u1160\u3164]/gu, '').toLowerCase()
    .replace(/\P{ASCII}/gu, c => TWINS[c] || c).replace(/(.)\1{3,}/gu, '$1$1$1');
}
const lettersIn = s => s.replace(/[^a-z]/g, '').length;
function found(text) {
  for (const ok of INNOCENT) text = text.replace(ok, ' . ');
  // Scores and dates are not words, so a match has to have real letters in it.
  return [...text.matchAll(WHOLE)].some(m => lettersIn(m[1]) > 1) || WORST.some((r, i) => [...text.matchAll(r)].some(m => i === 1 || lettersIn(m[1]) > 2));
}
function hasSlur(text) {
  text = plain(text);
  if (found(text)) return true;
  let run = ''; // s p e l l e d   o u t
  for (const bit of [...text.split(/[\s.,_\-/\\]+/), '  ']) {
    if (bit.length === 1) { run += bit; continue; }
    if (run.length > 2 && found(run)) return true;
    run = '';
  }
  return false;
}

function action({ lobby, token, type, value }) {
  const { t, seat } = find(lobby, token);
  if (!t) return { error: 'You are no longer seated at this table.' };
  const g = t.game;
  const s = t.seats[seat];
  if (type === 'signal') return relay(t, seat, value);
  if (type === 'look') return gaze(t, seat, value);
  if (type === 'rules') return setRules(t, seat, value);
  if (type === 'voice') {
    s.voice = value === true ? ++voiceSeq : 0;
    broadcast(t);
    return { ok: true };
  }
  let ok = true;
  if (type === 'bid') ok = G.bid(g, seat, value);
  else if (type === 'play') ok = G.play(g, seat, value);
  else if (type === 'renege') ok = callOut(t, seat, value);
  else if (type === 'bots' && g.phase === 'waiting') t.seats = t.seats.map((x, i) => x || botAt(i));
  else if (type === 'again' && g.phase === 'gameover') { t.game = G.newGame(t.rules); G.deal(t.game); }
  else if (type === 'leave') leave(t, seat);
  else if (type === 'chat') {
    const text = String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 200);
    if (!text || Date.now() - s.lastChat < 700) return { error: 'Slow down a moment.' };
    s.lastChat = Date.now();
    if (hasSlur(text)) return { error: 'Not sent. Racial slurs are not allowed here.' };
    say(t, shown(s), text);
    broadcast(t);
    return { ok: true };
  } else ok = false;
  if (!ok) return { error: "That move isn't allowed right now." };
  update(t);
  return { ok: true };
}

function events(req, res, url) {
  const { t, seat } = find(url.searchParams.get('lobby'), url.searchParams.get('token'));
  if (!t) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    return res.end('event: gone\ndata: {}\n\n');
  }
  const s = t.seats[seat];
  res.writeHead(200, {
    'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive', 'X-Accel-Buffering': 'no',
  });
  s.streams.add(res);
  t.emptySince = null;
  update(t);
  req.on('close', () => {
    s.streams.delete(res);
    if (!s.streams.size && t.seats.includes(s)) { s.awayAt = Date.now(); s.voice = 0; update(t); }
  });
}

// Heartbeat, plus clean-up of seats people walked away from.
setInterval(() => {
  for (const t of tables.values()) {
    const here = humans(t);
    for (const s of here) for (const res of s.streams) res.write('event: ping\ndata: {}\n\n'); // the page reconnects when these stop coming
    if (!here.length) continue;
    if (t.game.phase === 'waiting') {
      t.seats.forEach((s, i) => {
        if (s && !s.bot && !s.streams.size && Date.now() - s.awayAt > AWAY_LIMIT) { leave(t, i); update(t); }
      });
    }
    if (humans(t).some(connected)) t.emptySince = null;
    else if (!t.emptySince) t.emptySince = Date.now();
    else if (Date.now() - t.emptySince > EMPTY_LIMIT) reset(t);
  }
}, Math.max(20000 / FAST, 50)).unref();

const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Referrer-Policy': 'no-referrer' });
    return fs.createReadStream(path.join(__dirname, 'public', 'index.html')).pipe(res);
  }
  if (req.method === 'GET' && (url.pathname === '/scene3d.js' || url.pathname === '/world.js' || url.pathname === '/lay.js' || url.pathname === '/idle.js' || url.pathname === '/rooms.js' || url.pathname === '/voice.js' || url.pathname === '/sound.js' || url.pathname === '/settings.js' || url.pathname === '/music.js' || url.pathname === '/scenery.js' || url.pathname === '/friends.js' || url.pathname === '/holding.js' || url.pathname === '/rules.js')) {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'public', url.pathname.slice(1))).pipe(res);
  }
  if (req.method === 'GET' && url.pathname === '/art.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'public', 'art.js')).pipe(res);
  }
  // Optional official artwork: public/insignia/<lobby id>.png replaces the drawn emblem.
  const custom = url.pathname.match(/^\/insignia\/([a-z0-9]+)\.png$/);
  if (req.method === 'GET' && custom && tables.has(custom[1])) {
    const file = path.join(__dirname, 'public', 'insignia', custom[1] + '.png');
    if (fs.existsSync(file)) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return fs.createReadStream(file).pipe(res);
    }
    res.writeHead(204);
    return res.end();
  }
  if (req.method === 'GET' && url.pathname === '/api/lobbies') {
    return send(res, 200, [...tables.values()].map(t => ({
      id: t.id, name: t.name, blurb: t.blurb, playing: t.game.phase !== 'waiting', rules: t.rules,
      seats: t.seats.map(s => s && { name: shown(s), avatar: s.avatar, bot: s.bot }),
    })));
  }
  if (req.method === 'GET' && url.pathname === '/api/voice') return send(res, 200, { iceServers: ICE_SERVERS });
  if (req.method === 'GET' && url.pathname === '/api/account') return send(res, 200, { on: ACCOUNTS_ON });
  if (req.method === 'GET' && url.pathname === '/api/events') return events(req, res, url);
  if (req.method === 'POST' && ['/api/join', '/api/action', '/api/clan', '/api/clans', '/api/member', '/api/stats', '/api/friends', '/api/account', '/api/seat'].includes(url.pathname)) {
    let raw = '';
    req.on('data', d => { raw += d; if (raw.length > 24000) req.destroy(); });
    req.on('end', () => {
      let body;
      try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Bad request.' }); }
      if (!body || typeof body !== 'object') return send(res, 400, { error: 'Bad request.' });
      restore(body.pid, body.save);
      if (url.pathname === '/api/account') {
        const address = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim().slice(0, 60);
        account(body, address).catch(e => { console.error('Account:', e.message); return { error: 'Something went wrong. Try again.' }; })
          .then(out => { if (out.pid) out.save = seal(out.pid); send(res, out.error ? 400 : 200, out); });
        return;
      }
      const out = { '/api/join': join, '/api/action': action, '/api/clan': createClan, '/api/clans': clanList, '/api/member': setClan, '/api/stats': statsFor, '/api/friends': friends, '/api/seat': heldSeat }[url.pathname](body);
      if (body.pid && !out.error && !Array.isArray(out)) out.save = seal(body.pid);
      send(res, out.error ? 400 : 200, out);
    });
    return;
  }
  send(res, 404, { error: 'Not found.' });
});

server.listen(PORT, () => {
  console.log(`Spades is running. On this computer, open http://localhost:${PORT}`);
  // The addresses other people on the same Wi-Fi can use.
  for (const a of Object.values(require('os').networkInterfaces()).flat()) {
    if ((a.family === 'IPv4' || a.family === 4) && !a.internal) console.log(`Friends on your Wi-Fi can open http://${a.address}:${PORT}`);
  }
});
