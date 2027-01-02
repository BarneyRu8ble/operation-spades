'use strict';
const crypto = require('crypto');

const SUITS = ['C', 'D', 'H', 'S'];
const LOSE_SCORE = -200;

// House rules, each with its choices. The first is the standard one. Must match public/rules.js.
// high: which cards top the spades. to: the score that wins. bags: whether ten extra tricks cost 100.
// nil: whether nil may be bid. lead: whether spades must be broken before one is led.
const RULES = { high: ['ace', 'jja', 'jjda', 'jjdda'], to: [500, 350, 250], bags: [true, false], nil: [true, false], lead: ['broken', 'any'] };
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

function newGame(rules) {
  return {
    rules: cleanRules(rules),
    phase: 'waiting', dealer: crypto.randomInt(4), turn: null,
    hands: [[], [], [], []], bids: [null, null, null, null], tricks: [0, 0, 0, 0],
    trick: [], spadesBroken: false, scores: [0, 0], bags: [0, 0],
    summary: null, winner: null,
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
  if (!legalCards(g, seat).includes(card)) return false;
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

function scoreTeam(bids, tricks, bags, rules = cleanRules()) {
  let points = 0, bid = 0, taken = 0, newBags = 0;
  const notes = [];
  for (let i = 0; i < 2; i++) {
    if (bids[i] === 0) {
      if (tricks[i] === 0) { points += 100; notes.push('Nil made +100'); }
      else { points -= 100; newBags += tricks[i]; notes.push('Nil failed -100'); }
    } else {
      bid += bids[i];
      taken += tricks[i];
    }
  }
  if (bid > 0) {
    if (taken >= bid) {
      points += bid * 10;
      newBags += taken - bid;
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
    const r = scoreTeam([g.bids[t], g.bids[t + 2]], [g.tricks[t], g.tricks[t + 2]], g.bags[t], g.rules);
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
  const need = g.bids[seat] + g.bids[partner] - g.tricks[seat] - g.tricks[partner];
  return need > 0 && winners.length ? winners[0] : low;
}

module.exports = {
  RULES, cleanRules, newGame, deal, legalCards, trickWinner, bid, play, resolveTrick, scoreTeam, botBid, botCard, team,
};
