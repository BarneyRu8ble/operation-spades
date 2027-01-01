'use strict';
const assert = require('assert');
const G = require('./game');

assert.deepStrictEqual(G.scoreTeam([4, 3], [5, 3], 0).points, 71);
assert.strictEqual(G.scoreTeam([4, 3], [3, 3], 0).points, -70);
assert.strictEqual(G.scoreTeam([0, 4], [0, 4], 0).points, 140);
assert.strictEqual(G.scoreTeam([0, 4], [2, 4], 0).points, -58);
assert.strictEqual(G.scoreTeam([4, 4], [5, 4], 9).points, -19);

let hands = 0;
for (let n = 0; n < 500; n++) {
  const g = G.newGame();
  G.deal(g);
  while (g.phase !== 'gameover') {
    if (g.phase === 'handover') G.deal(g);
    assert.strictEqual(new Set(g.hands.flat()).size, 52);
    while (g.phase === 'bidding') assert(G.bid(g, g.turn, G.botBid(g, g.turn)));
    while (g.phase === 'playing') {
      if (g.trick.length === 4) G.resolveTrick(g);
      else assert(G.play(g, g.turn, G.botCard(g, g.turn)));
    }
    assert.strictEqual(g.tricks.reduce((a, b) => a + b), 13);
    assert(++hands < 100000, 'game never ended');
  }
}
console.log(`OK: 500 full games, ${hands} hands`);
