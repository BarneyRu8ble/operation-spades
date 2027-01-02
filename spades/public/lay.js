'use strict';
// How a card gets from a hand to the table: the timing and the path of each way of playing it.
const lay = (() => {
  // Keys are [time 0..1, ...values]. A trailing 'hit' speeds into that key instead of easing into it.
  function track(keys) {
    return u => {
      const n = keys.length, width = keys[0].filter(v => typeof v === 'number').length;
      let i = 0;
      while (i < n - 2 && u > keys[i + 1][0]) i++;
      const a = keys[i], b = keys[i + 1], span = b[0] - a[0], t = Math.max(0, Math.min(1, (u - a[0]) / span));
      return Array.from({ length: width - 1 }, (_, j) => {
        const k = j + 1;
        if (b[b.length - 1] === 'hit') return a[k] + (b[k] - a[k]) * t ** 2.4;
        // Smooth through the keys without overshooting a turn or a hold.
        const slope = m => {
          if (m <= 0 || m >= n - 1) return 0;
          const before = keys[m][k] - keys[m - 1][k], after = keys[m + 1][k] - keys[m][k];
          return before * after <= 0 ? 0 : (keys[m + 1][k] - keys[m - 1][k]) / (keys[m + 1][0] - keys[m - 1][0]);
        };
        const t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * span * slope(i) + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * span * slope(i + 1);
      });
    };
  }
  const UP = Math.PI / 2;
  // hand: [sideways swing, lift, how far along from the fan to the card's place on the table (0..1)].
  // tilt: the card, from upright in the fan to flat. lean: how far the player bends in from the hips.
  // The hand carries the card all the way, so it comes to rest exactly where it was put.
  const styles = {
    // Pinched out of the fan, carried over in an arc, laid down, pressed, and the hand lifts away.
    place: {
      ms: 1150, release: .66, land: .66, bend: .36,
      hand: track([[0, 0, 0, 0], [.17, -.14, .08, .04], [.42, -.2, .34, .52], [.66, 0, 0, 1], [.75, 0, 0, 1], [.84, -.02, .17, .92], [.93, -.16, .12, .36], [1, 0, 0, 0]]),
      lean: track([[0, 0], [.2, .15], [.66, 1], [.77, 1], [1, 0]]),
      tilt: track([[0, UP], [.17, 1.25], [.42, .45], [.66, 0], [1, 0]]),
    },
    // A throwaway: drawn back to the side and flicked, spinning, to its place.
    flick: {
      ms: 850, release: .46, land: .84, bend: .26,
      hand: track([[0, 0, 0, 0], [.25, -.38, .15, .02], [.46, -.14, .2, .58], [.64, -.1, .13, .68], [.82, -.22, .08, .3], [1, 0, 0, 0]]),
      lean: track([[0, 0], [.46, 1], [1, 0]]),
      tilt: track([[0, UP], [.25, .55], [.46, .12], [1, .12]]),
    },
    // The big moment: reared back, held a beat, and brought down hard with the whole body.
    slam: {
      ms: 1650, release: .62, land: .62, bend: .38,
      hand: track([[0, 0, 0, 0], [.14, -.18, .15, .02], [.4, -.34, .9, .16], [.53, -.36, .98, .1], [.62, 0, 0, 1, 'hit'], [.78, 0, 0, 1], [.87, -.02, .24, .86], [1, 0, 0, 0]]),
      lean: track([[0, 0], [.45, -.6], [.62, 1.15, 'hit'], [.78, 1.1], [1, 0]]),
      tilt: track([[0, UP], [.14, 1.45], [.4, 1.7], [.53, 1.8], [.62, 0, 'hit'], [1, 0]]),
    },
  };

  // Which way to play it, judged only from what is on the table so everyone sees the same thing.
  function pick(trick, n) {
    const card = trick[n].card, rank = c => +c.slice(1);
    const beats = (a, b) => (a[0] === b[0] ? rank(a) > rank(b) : a[0] === 'S');
    const best = trick.slice(0, n).reduce((top, t) => (!top || beats(t.card, top) ? t.card : top), null);
    const takes = !!best && beats(card, best), led = trick[0].card[0];
    // The ace of spades or anything over it, trumping in, or winning the trick with an ace as the last to play.
    if ((card[0] === 'S' && rank(card) >= 14) || (takes && card[0] === 'S' && led !== 'S') || (takes && n === 3 && rank(card) === 14)) return 'slam';
    if (best && !takes && (rank(card) <= 5 || (card[0] !== led && card[0] !== 'S'))) return 'flick';
    return 'place';
  }
  return { styles, pick };
})();
