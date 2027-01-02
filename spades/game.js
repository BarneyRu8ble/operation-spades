'use strict';
const crypto = require('crypto');

const SUITS = ['C', 'D', 'H', 'S'];
const LOSE_SCORE = -200;

// House rules, each with its choices. The first is the standard one. Must match public/rules.js.
// high: which cards top the spades. to: the score that wins. bags: whether ten extra tricks cost 100.
// nil: whether nil may be bid. lead: whether spades must be broken before one is led. renege: whether a player may
// fail to follow suit while holding it, and be called out for it.
const RULES = { high: ['ace', 'jja', 'jjda', 'jjdda'], to: [500, 350, 250], bags: [true, false], nil: [true, false], lead: ['broken', 'any'], renege: [false, true] };
const cleanRules = v => Object.fromEntries(Object.entries(RULES).map(([k, ok]) => [k, ok.includes(v?.[k]) ? v[k] : ok[0]]));

// A card is its suit and rank. Cards above the ace of spades are spades in every way, so they follow suit, trump
// and break spades like the rest: S15 is the high two of spades, S16 the high two of diamonds, S17 and S18 the jokers.
const ABOVE_ACE = { ace: [], jja: ['S17', 'S18'], jjda: ['S15', 'S17', 'S18'], jjdda: ['S15', 'S16', 'S17', 'S18'] };
// What makes room for them: the jokers replace two red and black twos, and a high two is not also a low one.
const LEFT_OUT = { ace: [], jja: ['H2', 'C2'], jjda: ['H2', 'C2', 'S2'], jjdda: ['H2', 'C2', 'S2', 'D2'] };

const suit = c => c[0];
const rank = c => Number(c.slice(1));
const team = seat => seat % 2;

function shuffledDeck(high = 'ace') {
  const d = [...ABOVE_ACE[high]];
  for (const s of SUITS) for (let r = 2; r <= 14; r++) if (!LEFT_OUT[high].includes(s + r)) d.push(s + r);
  for (let i = d.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

// Reneging in one hand. Only `reneged` is a secret: everything else can be worked out by watching the table.
const RENEGE_TRICKS = 3; // what a caught renege costs, and a wrong call
const noReneges = () => ({
  reneged: [false, false, false, false], // broke suit and has not been called out for it
  denied: ['', '', '', ''],              // the suits each player has shown to be out of
  proven: [false, false, false, false],  // has since played a suit they were "out of"
  nilLost: [false, false, false, false], // bid nil and was caught
  wrong: [false, false, false, false],   // called a renege that was not one
  moved: [0, 0],                         // tricks given to each team by calls, below zero when taken away
});

function newGame(rules) {
  return {
    rules: cleanRules(rules),
    phase: 'waiting', dealer: crypto.randomInt(4), turn: null,
    hands: [[], [], [], []], bids: [null, null, null, null], tricks: [0, 0, 0, 0],
    trick: [], spadesBroken: false, scores: [0, 0], bags: [0, 0],
    summary: null, winner: null, ...noReneges(),
  };
}

function deal(g) {
  const d = shuffledDeck(g.rules.high);
  const order = { C: 0, D: 1, H: 2, S: 3 };
  g.hands = [0, 1, 2, 3].map(i =>
    d.slice(i * 13, i * 13 + 13).sort((a, b) => order[suit(a)] - order[suit(b)] || rank(a) - rank(b)));
  g.dealer = (g.dealer + 1) % 4;
  g.turn = (g.dealer + 1) % 4;
  g.phase = 'bidding';
  g.bids = [null, null, null, null];
  g.tricks = [0, 0, 0, 0];
  g.trick = [];
  g.spadesBroken = false;
  g.summary = null;
  Object.assign(g, noReneges());
}

function legalCards(g, seat) {
  const hand = g.hands[seat];
  if (g.trick.length === 0) {
    if (g.spadesBroken || g.rules.lead === 'any') return hand.slice();
    const other = hand.filter(c => suit(c) !== 'S');
    return other.length ? other : hand.slice();
  }
  const led = suit(g.trick[0].card);
  const follow = hand.filter(c => suit(c) === led);
  return follow.length ? follow : hand.slice();
}

// The cards that would break suit. They can only be played under the house rule.
function renegeCards(g, seat) {
  if (!g.rules.renege || !g.trick.length) return [];
  const legal = legalCards(g, seat);
  return g.hands[seat].filter(c => !legal.includes(c));
}

function beats(card, best) {
  if (suit(card) === suit(best)) return rank(card) > rank(best);
  return suit(card) === 'S';
}

function trickWinner(trick) {
  return trick.reduce((best, p) => (beats(p.card, best.card) ? p : best));
}

function bid(g, seat, n) {
  if (g.phase !== 'bidding' || g.turn !== seat) return false;
  if (!Number.isInteger(n) || n < (g.rules.nil ? 0 : 1) || n > 13) return false;
  g.bids[seat] = n;
  g.turn = (seat + 1) % 4;
  if (g.bids.every(b => b !== null)) g.phase = 'playing';
  return true;
}

// The fourth card leaves turn = null until resolveTrick(), so everyone can see it.
function play(g, seat, card) {
  if (g.phase !== 'playing' || g.turn !== seat) return false;
  const reneges = renegeCards(g, seat).includes(card);
  if (!reneges && !legalCards(g, seat).includes(card)) return false;
  const led = g.trick.length ? suit(g.trick[0].card) : suit(card);
  if (g.denied[seat].includes(suit(card))) g.proven[seat] = true;
  if (suit(card) !== led) g.denied[seat] += suit(led);
  if (reneges) g.reneged[seat] = true;
  g.hands[seat] = g.hands[seat].filter(c => c !== card);
  g.trick.push({ seat, card });
  if (suit(card) === 'S') g.spadesBroken = true;
  g.turn = g.trick.length === 4 ? null : (seat + 1) % 4;
  return true;
}

function resolveTrick(g) {
  if (g.trick.length !== 4) return;
  const w = trickWinner(g.trick).seat;
  g.tricks[w]++;
  g.trick = [];
  g.turn = w;
  if (g.hands.every(h => h.length === 0)) scoreHand(g);
}

// One player says another, on the other team, has reneged. Right or wrong, tricks change hands: true if they were right,
// false if not, null if they may not call now. A call settles everything that player has done so far.
function callRenege(g, by, on) {
  if (!g.rules.renege || g.phase !== 'playing' || g.wrong[by] || ![0, 1, 2, 3].includes(on) || team(by) === team(on)) return null;
  const right = g.reneged[on], winners = team(right ? by : on);
  g.moved[winners] += RENEGE_TRICKS;
  g.moved[1 - winners] -= RENEGE_TRICKS;
  if (!right) { g.wrong[by] = true; return false; }
  if (g.bids[on] === 0) g.nilLost[on] = true;
  g.reneged[on] = g.proven[on] = false;
  g.denied[on] = '';
  return true;
}

// A computer player only calls what the cards on the table have already proved. Gives [caller, reneger].
function botCall(g, isBot) {
  for (const on of [0, 1, 2, 3]) {
    const by = g.proven[on] ? [(on + 1) % 4, (on + 3) % 4].find(s => isBot[s] && !g.wrong[s]) : undefined;
    if (by !== undefined) return [by, on];
  }
  return null;
}

// moved: tricks given or taken by renege calls. nilLost: whose nil was lost by being caught.
function scoreTeam(bids, tricks, bags, rules = cleanRules(), moved = 0, nilLost = []) {
  let points = 0, bid = 0, taken = 0, newBags = 0;
  const notes = [];
  for (let i = 0; i < 2; i++) {
    if (bids[i] === 0) {
      if (tricks[i] === 0 && !nilLost[i]) { points += 100; notes.push('Nil made +100'); }
      else { points -= 100; newBags += tricks[i]; notes.push('Nil failed -100'); }
    } else {
      bid += bids[i];
      taken += tricks[i];
    }
  }
  if (moved) notes.push(`Renege: ${Math.abs(moved)} tricks ${moved > 0 ? 'gained' : 'lost'}`);
  if (bid > 0) {
    // Tricks won by a call help to make the bid, but never turn into bags.
    const extra = Math.max(0, Math.min(taken, taken + moved) - bid);
    taken = Math.max(0, taken + moved);
    if (taken >= bid) {
      points += bid * 10;
      newBags += extra;
      notes.push(`Made ${bid} (took ${taken}) +${bid * 10}`);
    } else {
      points -= bid * 10;
      notes.push(`Set: bid ${bid}, took ${taken} -${bid * 10}`);
    }
  }
  if (newBags) { points += newBags; notes.push(`${newBags} ${rules.bags ? 'bag(s)' : 'extra'} +${newBags}`); }
  if (rules.bags) bags += newBags;
  while (bags >= 10) { bags -= 10; points -= 100; notes.push('10 bags -100'); }
  return { points, bags, notes };
}

function scoreHand(g) {
  g.summary = [0, 1].map(t => {
    const r = scoreTeam([g.bids[t], g.bids[t + 2]], [g.tricks[t], g.tricks[t + 2]], g.bags[t], g.rules, g.moved[t], [g.nilLost[t], g.nilLost[t + 2]]);
    g.scores[t] += r.points;
    g.bags[t] = r.bags;
    return r;
  });
  g.turn = null;
  const [a, b] = g.scores;
  const over = a >= g.rules.to || b >= g.rules.to || a <= LOSE_SCORE || b <= LOSE_SCORE;
  if (over && a !== b) {
    g.phase = 'gameover';
    g.winner = a > b ? 0 : 1;
  } else {
    g.phase = 'handover';
  }
}

function botBid(g, seat) {
  const hand = g.hands[seat];
  const by = s => hand.filter(c => suit(c) === s);
  let n = 0;
  for (const s of ['C', 'D', 'H']) {
    const cards = by(s);
    if (cards.some(c => rank(c) === 14)) n += 1;
    if (cards.some(c => rank(c) === 13) && cards.length > 1 && cards.length < 6) n += 0.75;
  }
  const spades = by('S');
  // Only the three best spades in the deck are sure tricks, and with jokers in it everyone holds more spades.
  const high = ABOVE_ACE[g.rules.high], sure = ['S12', 'S13', 'S14', ...high].slice(-3);
  n += spades.filter(c => sure.includes(c)).length;
  n += Math.max(0, spades.length - (high.length ? 3.5 : 3)) * 0.8;
  return Math.max(1, Math.min(13, Math.round(n)));
}

function botCard(g, seat) {
  // Lowest first, spades counted as most valuable.
  const value = c => rank(c) + (suit(c) === 'S' ? 20 : 0);
  const legal = legalCards(g, seat).sort((a, b) => value(a) - value(b));
  const low = legal[0];
  const high = legal[legal.length - 1];
  const nil = g.bids[seat] === 0;
  if (!g.trick.length) {
    if (nil) return low;
    return legal.find(c => suit(c) !== 'S' && rank(c) === 14) || low;
  }
  const best = trickWinner(g.trick);
  const winners = legal.filter(c => beats(c, best.card));
  if (nil) {
    const losers = legal.filter(c => !beats(c, best.card));
    return losers.length ? losers[losers.length - 1] : high;
  }
  const partner = (seat + 2) % 4;
  if (best.seat === partner && g.bids[partner] !== 0) return low;
  const need = g.bids[seat] + g.bids[partner] - g.tricks[seat] - g.tricks[partner] - g.moved[team(seat)];
  return need > 0 && winners.length ? winners[0] : low;
}

module.exports = {
  RULES, cleanRules, newGame, deal, legalCards, renegeCards, callRenege, botCall, trickWinner, bid, play, resolveTrick, scoreTeam, botBid, botCard, team,
};
