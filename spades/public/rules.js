'use strict';
// House rules: what can be chosen, how it is put into words, and the box to choose it in. Your own choices are kept
// in this browser and go with you to any table you open. They must match RULES in game.js, which has the last word.
const houseRules = (() => {
  const HIGH = [ // [value, name, what it means, the top spades from the highest down]; the standard one first
    ['ace', 'Standard', 'The ace of spades is the highest card.', ['S14', 'S13', 'S12', 'S11']],
    ['jja', 'Joker Joker Ace', 'Big joker, little joker, then the ace. The jokers take the place of the 2♥ and 2♣.', ['S18', 'S17', 'S14', 'S13']],
    ['jjda', 'Joker Joker Deuce Ace', 'Big joker, little joker, 2♠, then the ace. The jokers take the place of the 2♥ and 2♣.', ['S18', 'S17', 'S15', 'S14', 'S13']],
    ['jjdda', 'Joker Joker Deuce Deuce Ace', 'Big joker, little joker, 2♦, 2♠, then the ace. The 2♦ plays as a spade. The jokers take the place of the 2♥ and 2♣.', ['S18', 'S17', 'S16', 'S15', 'S14']],
  ];
  const REST = [ // [key, label, [value, name, how it reads in a list of changes]...]; the standard one first
    ['to', 'Play to', [500, '500'], [350, '350', 'to 350'], [250, '250', 'to 250']],
    ['bags', 'Every 10 bags', [true, 'Lose 100'], [false, 'No penalty', 'no bag penalty']],
    ['nil', 'Nil bids', [true, 'Allowed'], [false, 'Not allowed', 'no nil']],
    ['lead', 'Lead with spades', ['broken', 'Once broken'], ['any', 'Any time', 'lead spades any time']],
    ['renege', 'Reneging (3 tricks if caught)', [false, 'Blocked'], [true, 'Allowed', 'reneging allowed']],
  ];
  const STANDARD = { high: 'ace', ...Object.fromEntries(REST.map(([key, , first]) => [key, first[0]])) };
  const choices = key => (key === 'high' ? HIGH : REST.find(r => r[0] === key).slice(2)).map(o => o[0]);
  const clean = v => Object.fromEntries(Object.keys(STANDARD).map(key => [key, choices(key).includes(v?.[key]) ? v[key] : STANDARD[key]]));
  const same = (a, b) => JSON.stringify(clean(a)) === JSON.stringify(clean(b));
  // Only what differs from the standard game: "Joker Joker Deuce Ace, to 350".
  function words(rules) {
    const r = clean(rules);
    const said = [r.high !== 'ace' && HIGH.find(h => h[0] === r.high)[1], ...REST.map(([key, , ...options]) => options.find(o => o[0] === r[key])[2])].filter(Boolean).join(', ');
    return said ? said[0].toUpperCase() + said.slice(1) : 'Standard';
  }

  let mine = STANDARD, changed = () => {};
  try { mine = clean(JSON.parse(localStorage.getItem('houseRules'))); } catch {}

  const make = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  let box = null;
  // rules: what to show. note: who they are for. can: whether they may be changed here and now.
  // done(rules): puts them into use, and gives back the reason if that did not work.
  function open({ rules, note, can, done }) {
    if (box) return;
    let now = clean(rules), drawn = '';
    const shown = [], about = make('p', { className: 'about' }), top = make('div', { className: 'topcards' }), error = make('p', { className: 'problem' });
    error.setAttribute('role', 'alert');
    top.setAttribute('role', 'img');
    function pick(key, label, options, className) {
      const group = make('div', { className });
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      for (const [value, name] of options) {
        const button = make('button', { type: 'button', textContent: name, disabled: !can });
        button.onclick = () => { now = { ...now, [key]: value }; show(); };
        shown.push(() => button.setAttribute('aria-pressed', now[key] === value));
        group.append(button);
      }
      return group;
    }
    function show() {
      error.textContent = '';
      shown.forEach(f => f());
      if (drawn === now.high) return;
      drawn = now.high;
      const [, name, what, cards] = HIGH.find(h => h[0] === now.high);
      about.textContent = what;
      top.setAttribute('aria-label', `The top spades in ${name}, highest first`);
      top.replaceChildren(...cards.map(c => make('div', { innerHTML: cardFace(c) }))); // only our own drawings go in here
    }
    const shut = make('button', { type: 'button', textContent: can ? 'Cancel' : 'Close' });
    shut.onclick = () => box.close();
    const standard = make('button', { type: 'button', className: 'left', textContent: 'Standard' });
    standard.onclick = () => { now = STANDARD; show(); };
    const use = make('button', { type: 'button', className: 'primary', textContent: 'Use these rules' });
    use.onclick = async () => {
      const wanted = now;
      use.disabled = true;
      const problem = await done(wanted);
      use.disabled = false;
      if (problem) { error.textContent = problem; return; }
      mine = wanted;
      try { localStorage.setItem('houseRules', JSON.stringify(mine)); } catch {}
      changed();
      box?.close();
    };
    box = make('dialog', { id: 'rulebox' }, make('h2', { id: 'rulebox-title', textContent: 'House rules' }), make('p', { className: 'about', textContent: note }),
      make('h3', { textContent: 'Highest spades' }), pick('high', 'Highest spades', HIGH, 'highs'), top, about,
      make('h3', { textContent: 'Scoring and play' }),
      ...REST.map(([key, label, ...options]) => make('div', { className: 'setting' }, make('span', { textContent: label }), pick(key, label, options, 'choice'))),
      error, make('div', { className: 'menu' }, ...(can ? [standard, shut, use] : [shut])));
    box.setAttribute('aria-labelledby', 'rulebox-title');
    let outside = false; // a click on the dimmed room around the box closes it
    box.onpointerdown = e => { outside = e.target === box; };
    box.onclick = e => { if (outside && e.target === box) box.close(); };
    box.onclose = () => { box.remove(); box = null; };
    document.body.append(box);
    show();
    box.showModal();
    box.scrollTop = 0;
    box.focus();
  }
  return { clean, same, words, open, close: () => box?.close(), get mine() { return mine; }, onChange: fn => { changed = fn; fn(); } };
})();
