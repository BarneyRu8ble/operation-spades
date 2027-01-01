'use strict';
// The friends list: a tab on the main menu, and a small menu at the table for adding who you play with.
function friendsList({ view, tab, button, solo, post, me, join }) {
  const make = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.filter(k => k !== null && k !== false));
    return n;
  };
  const dashed = code => `${code.slice(0, 4)}-${code.slice(4)}`;
  if (solo) {
    view.append(make('p', { className: 'hint', textContent: 'Friends need the online version of Operation Spades, where other people can sit at your table. This solo copy only has computer players.' }));
    button.hidden = true;
    return { refresh() {}, close() {} };
  }

  let data = null, drawn = '', armed = '', timer = 0;
  const count = make('i', { className: 'count', hidden: true });
  tab.append(count);

  // ---------- the menu tab: these parts stay put, so typing is never interrupted ----------
  const myCode = make('b', { textContent: '…' });
  const copy = make('button', { type: 'button', textContent: 'Copy' });
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(myCode.textContent); copy.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(myCode); copy.textContent = 'Selected'; }
    setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
  };
  const codeBox = make('input', { maxLength: 12, placeholder: 'Their friend code', autocomplete: 'off', spellcheck: false });
  codeBox.setAttribute('aria-label', 'Their friend code');
  const note = make('p', { className: 'note' });
  note.setAttribute('role', 'status');
  const form = make('form', { className: 'row' }, codeBox, make('button', { className: 'primary', textContent: 'Send request' }));
  const lists = make('div');
  view.append(
    make('p', { className: 'hint', textContent: 'Swap friend codes, or add people you meet at a table. Once you both agree, you can see when the other is online and join them.' }),
    make('div', { className: 'box mycode row' }, make('span', { textContent: 'Your friend code' }), myCode, copy),
    make('div', { className: 'box addpal' }, make('h3', { textContent: 'Add a friend' }), form, note),
    lists,
  );
  form.onsubmit = async e => {
    e.preventDefault();
    const code = codeBox.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) return codeBox.focus();
    const out = await send({ op: 'add', code });
    if (out.error) return;
    codeBox.value = '';
    note.textContent = out.friends.some(f => f.code === code) ? 'You are now friends.' : 'Request sent. They will see it under Friends.';
  };

  // ---------- at the table ----------
  const tableNote = make('p', { className: 'note' });
  tableNote.setAttribute('role', 'status');
  const tableLists = make('div');
  const done = make('button', { type: 'button', className: 'primary', textContent: 'Back to game' });
  const dialog = make('dialog', { id: 'palmenu' }, make('h2', { textContent: 'Friends' }), tableLists, tableNote, make('div', { className: 'menu' }, done));
  dialog.setAttribute('aria-label', 'Friends');
  document.body.append(dialog);
  done.onclick = () => dialog.close();
  button.onclick = () => { tableNote.textContent = ''; armed = ''; dialog.showModal(); draw(); refresh(); };

  // ---------- one row for one person ----------
  const row = (p, status, lamp, ...actions) => make('div', { className: 'pal' },
    lamp !== null && make('span', { className: 'lamp ' + lamp }),
    make('span', { className: 'pname' }, `${p.rank} ${p.name}`, status && make('small', { textContent: status })),
    make('span', { className: 'pbtns' }, ...actions));
  const act = (label, body, className = '') => {
    const b = make('button', { type: 'button', textContent: label, className });
    b.onclick = () => send(body);
    return b;
  };
  function friendRow(f, atTable) {
    const at = f.at, free = at ? at.open.length : 0;
    const status = at ? `In ${at.room}, ${free ? `${free} ${free === 1 ? 'seat' : 'seats'} open` : 'table full'}` : f.online ? 'Online, on the menu' : 'Offline';
    // Removing takes a second press.
    const remove = make('button', { type: 'button', textContent: armed === f.code ? 'Really remove?' : 'Remove' });
    remove.onclick = () => {
      if (armed !== f.code) { armed = f.code; return draw(); }
      armed = '';
      send({ op: 'remove', code: f.code });
    };
    let sit = null;
    if (!atTable && free) { // the seat across from them makes you partners
      const partner = (at.seat + 2) % 4;
      sit = make('button', { type: 'button', className: 'primary', textContent: at.open.includes(partner) ? 'Join as partner' : 'Join' });
      sit.onclick = () => join(at.lobby, at.open.includes(partner) ? partner : at.open[0]);
    }
    return row(f, status, at ? 'busy' : f.online ? '' : 'off', sit, !atTable && remove);
  }
  const section = (title, extra, rows) => [make('h3', { className: 'group' }, title, make('span', { textContent: extra })), ...rows];
  const empty = text => make('p', { className: 'dim', textContent: text });
  const requests = () => (data.asks.length ? section('Friend requests', '', data.asks.map(p => row(p, 'Wants to be your friend', null,
    act('Accept', { op: 'accept', code: p.code }, 'primary'), act('Decline', { op: 'decline', code: p.code })))) : []);
  const online = () => `${data.friends.filter(f => f.online).length} online`;

  function draw() {
    if (!data) return;
    myCode.textContent = dashed(data.code);
    count.textContent = data.asks.length;
    count.hidden = !data.asks.length;
    button.classList.toggle('news', !!data.asks.length);
    button.title = data.asks.length ? `Friends (${data.asks.length} waiting)` : 'Friends';
    lists.replaceChildren(
      ...requests(),
      ...section('Your friends', data.friends.length ? online() : '', data.friends.length ? data.friends.map(f => friendRow(f, false)) : [empty('No friends yet. Send someone your code, or type theirs above.')]),
      ...(data.sent.length ? section('Waiting for an answer', '', data.sent.map(p => row(p, 'Request sent', null, act('Cancel', { op: 'cancel', code: p.code })))) : []),
    );
    if (!dialog.open) return;
    const here = data.table.map(p => {
      if (p.state === 'friend') return row(p, 'Your friend', null);
      if (p.state === 'sent') return row(p, 'Request sent', null);
      return row(p, p.state === 'asked' ? 'Wants to be your friend' : '', null, act(p.state === 'asked' ? 'Accept' : 'Add friend', { op: 'add', seat: p.seat }, 'primary'));
    });
    // People at this table are answered in their own row, so they are not listed twice.
    const rest = data.asks.filter(a => !data.table.some(p => p.state === 'asked' && p.name === a.name));
    tableLists.replaceChildren(
      ...section('At this table', '', here.length ? here : [empty('Only computer players here. When other people sit down, you can add them.')]),
      ...(rest.length ? requests() : []),
      ...section('Your friends', data.friends.length ? online() : '', data.friends.length ? data.friends.map(f => friendRow(f, true)) : [empty('No friends yet.')]),
      make('p', { className: 'dim' }, `Your friend code: ${dashed(data.code)}`),
    );
  }

  function take(out) {
    data = out;
    const now = JSON.stringify(out) + dialog.open;
    if (now === drawn) return; // leaves the buttons alone when nothing changed
    drawn = now;
    draw();
  }
  async function send(body) {
    const out = await post('/api/friends', { ...me(), ...body });
    const say = dialog.open ? tableNote : note;
    say.textContent = out.error || '';
    if (!out.error) { drawn = ''; take(out); }
    return out;
  }
  // Checking in also tells your friends that you are online.
  async function refresh() {
    clearTimeout(timer);
    const out = await post('/api/friends', me());
    if (!out.error) take(out);
    clearTimeout(timer);
    timer = setTimeout(refresh, 4000);
  }
  refresh();
  return {
    refresh,
    close() { dialog.close(); },
  };
}
