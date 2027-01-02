'use strict';
// The settings menu. Choices are kept in this browser; the page decides what each one does.
const settings = (() => {
  const touch = matchMedia('(pointer: coarse)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULTS = { mute: false, master: 100, effects: 70, music: 0, voice: 100, sensitivity: 100, invert: false, lock: false, motion: false,
    quality: 'high', movement: !still, shake: !still, popups: true, confirm: touch };

  const now = { ...DEFAULTS };
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const kept = read('settings');
  if (kept) {
    for (const [key, value] of Object.entries(kept)) if (key in DEFAULTS && typeof value === typeof DEFAULTS[key]) now[key] = value;
  } else { // what the old sound button and Lock view button remembered
    const old = read('sound');
    if (old) { now.mute = old.on === false; if (old.volume >= 0 && old.volume <= 1) now.effects = Math.round(old.volume * 100); }
    try { now.lock = !!localStorage.getItem('lockView'); } catch {}
  }
  const keep = () => { try { localStorage.setItem('settings', JSON.stringify(now)); } catch {} };

  let apply = () => {}, dialog = null;
  const shown = []; // one function per control, to show its current value
  const refresh = () => shown.forEach(show => show());
  function set(key, value) {
    if (now[key] === value) return;
    now[key] = value;
    keep();
    apply(now, key);
    refresh();
  }

  const make = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };
  function slider(key, label, { min = 0, max = 100, step = 5, done } = {}) {
    const input = make('input', { type: 'range', min, max, step, id: 'set-' + key }), value = make('output');
    input.oninput = () => set(key, +input.value);
    if (done) input.onchange = done;
    shown.push(() => { input.value = now[key]; value.textContent = now[key] + '%'; });
    return make('div', { className: 'setting' }, make('label', { htmlFor: input.id, textContent: label }), input, value);
  }
  function toggle(key, label) {
    const button = make('button', { type: 'button', id: 'set-' + key });
    button.onclick = () => set(key, !now[key]);
    shown.push(() => { button.textContent = now[key] ? 'On' : 'Off'; button.setAttribute('aria-pressed', now[key]); });
    return make('div', { className: 'setting' }, make('label', { htmlFor: button.id, textContent: label }), button);
  }
  function choice(key, label, options) {
    const group = make('div', { className: 'choice' });
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    for (const [value, text] of options) {
      const button = make('button', { type: 'button', textContent: text });
      button.onclick = () => set(key, value);
      shown.push(() => button.setAttribute('aria-pressed', now[key] === value));
      group.append(button);
    }
    return make('div', { className: 'setting' }, make('span', { textContent: label }), group);
  }

  // Builds the menu once. rules: what the house rules are, and how to open them. has3d: there is a room to look round. online: there is voice chat.
  function build({ rules, has3d, online, tryEffects, leave }) {
    const section = (title, ...rows) => make('section', {}, make('h3', { textContent: title }), ...rows);
    const close = make('button', { type: 'button', id: 'set-close', className: 'primary', textContent: 'Done' });
    close.onclick = () => dialog.close();
    const reset = make('button', { type: 'button', id: 'set-reset', textContent: 'Reset to defaults' });
    reset.onclick = () => { Object.assign(now, DEFAULTS); keep(); apply(now); refresh(); };
    const quit = make('button', { type: 'button', id: 'set-leave', textContent: 'Leave table' });
    quit.onclick = () => { dialog.close(); leave(); };
    const screen = make('button', { type: 'button', id: 'set-fullscreen' });
    screen.onclick = () => {
      const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
      done?.catch(() => { screen.textContent = 'Not available here'; });
    };
    const ruled = make('span'), change = make('button', { type: 'button', className: 'wide', textContent: 'House rules' });
    change.onclick = rules.open;
    shown.push(() => { ruled.textContent = rules.words(); });
    const showScreen = () => { screen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; };
    document.addEventListener('fullscreenchange', showScreen);
    shown.push(showScreen);

    dialog = make('dialog', { id: 'settings' },
      make('h2', { id: 'settings-title', textContent: 'Settings' }),
      section('Sound',
        toggle('mute', 'Mute everything'),
        slider('master', 'Master volume', { done: tryEffects }),
        slider('effects', 'Sound effects', { done: tryEffects }),
        slider('music', 'Music'),
        ...(online ? [slider('voice', 'Voice chat')] : [])),
      ...(has3d ? [
        section('Camera',
          slider('sensitivity', 'Look sensitivity', { min: 50, max: 200, step: 10 }),
          toggle('invert', 'Invert up and down'),
          ...(touch ? [toggle('motion', 'Move phone to look around')] : []),
          toggle('lock', 'Lock view on the table')),
        section('Graphics',
          choice('quality', 'Quality', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]),
          toggle('movement', 'Players move in their seats'),
          toggle('shake', 'Screen shake on slams'),
          ...(document.fullscreenEnabled ? [make('div', { className: 'setting' }, make('span', { textContent: 'Screen' }), screen)] : [])),
      ] : []),
      section('Gameplay',
        make('div', { className: 'setting' }, ruled, change),
        toggle('confirm', 'Confirm before playing a card'),
        toggle('popups', 'Show new chat messages')),
      make('div', { className: 'menu' }, quit, reset, close));
    dialog.setAttribute('aria-labelledby', 'settings-title');
    // A click on the dimmed room around the menu closes it.
    let outside = false;
    dialog.onpointerdown = e => { outside = e.target === dialog; };
    dialog.onclick = e => { if (outside && e.target === dialog) dialog.close(); };
    document.body.append(dialog);
    refresh();
  }
  function open(playing) {
    if (!dialog || dialog.open) return;
    dialog.querySelector('#set-leave').hidden = !playing;
    dialog.querySelector('#set-close').textContent = playing ? 'Back to game' : 'Done';
    refresh();
    dialog.showModal();
    dialog.scrollTop = 0;
    dialog.focus();
  }

  return {
    values: now, set, build, open,
    close() { if (dialog?.open) dialog.close(); },
    get isOpen() { return !!dialog?.open; },
    // Runs fn now and again after every change.
    use(fn) { apply = fn; apply(now); },
  };
})();
