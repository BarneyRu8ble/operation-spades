'use strict';
// Table voice chat. Audio goes directly between players' browsers (WebRTC); the server only introduces them.
function voiceChat({ box, send, supported, iceServers }) {
  let mic = null, muted = false, view = null, asking = false, note = '', loud = 1;
  const peers = new Map(); // seat -> { key, id, pc, audio }
  const silenced = new Set(); // seats you have muted for yourself

  const button = (textContent, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent, onclick });
  const line = textContent => Object.assign(document.createElement('span'), { className: 'hint', textContent });

  function drop(seat) {
    const p = peers.get(seat);
    if (!p) return;
    p.pc.close();
    p.audio.remove();
    peers.delete(seat);
  }

  function peer(seat, id) {
    const key = `${view.seats[view.you].voice}:${id}`;
    const old = peers.get(seat);
    if (old && old.key === key) return old;
    drop(seat);
    const pc = new RTCPeerConnection({ iceServers });
    const audio = Object.assign(document.createElement('audio'), { autoplay: true, muted: silenced.has(seat), volume: loud });
    document.body.append(audio);
    const p = { key, id, pc, audio };
    peers.set(seat, p);
    for (const track of mic.getAudioTracks()) pc.addTrack(track, mic);
    pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
    pc.onconnectionstatechange = draw;
    return p;
  }

  // Waits for the network addresses so each side sends a single, complete message.
  const gathered = pc => new Promise(done => {
    if (pc.iceGatheringState === 'complete') return done();
    pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && done());
    setTimeout(done, 2500);
  });

  async function describe(seat, p, description) {
    await p.pc.setLocalDescription(description);
    await gathered(p.pc);
    if (peers.get(seat) === p) send('signal', { to: seat, toId: p.id, kind: p.pc.localDescription.type, sdp: p.pc.localDescription.sdp });
  }

  function connect() {
    const me = view.seats[view.you];
    if (!mic) return;
    // A dropped connection turns voice off at the server, so switch it back on.
    if (!me.voice) { if (!asking) { asking = true; Promise.resolve(send('voice', true)).finally(() => { asking = false; }); } return; }
    view.seats.forEach((s, i) => {
      if (i === view.you) return;
      if (!s || !s.voice) return drop(i);
      const before = peers.get(i);
      const p = peer(i, s.voice);
      // The lower seat number places the call.
      if (p !== before && view.you < i) p.pc.createOffer().then(o => describe(i, p, o)).catch(() => {});
    });
  }

  async function signal({ from, fromId, toId, kind, sdp }) {
    if (!mic || !view || view.seats[view.you].voice !== toId) return;
    try {
      const p = peer(from, fromId);
      await p.pc.setRemoteDescription({ type: kind, sdp });
      if (kind === 'offer') await describe(from, p, await p.pc.createAnswer());
    } catch { drop(from); }
  }

  async function start() {
    note = '';
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      note = 'Could not use your microphone. Allow it in your browser, then try again.';
      return draw();
    }
    muted = false;
    await send('voice', true);
    draw();
  }

  function stop(tell = true) {
    if (mic) for (const t of mic.getTracks()) t.stop();
    mic = null;
    for (const seat of [...peers.keys()]) drop(seat);
    if (tell) send('voice', false);
    draw();
  }

  function draw() {
    if (!supported) return box.replaceChildren(line('Voice chat works in the online version, between players at the same table.'));
    if (!view) return box.replaceChildren();
    const others = view.seats.map((s, i) => [s, i]).filter(([s, i]) => s && s.voice && i !== view.you);
    if (!mic) {
      const who = others.length ? `In voice: ${others.map(([s]) => s.name).join(', ')}` : 'No one else is in voice yet.';
      return box.replaceChildren(button('Join voice chat', start), line(note || who));
    }
    const mine = button(muted ? 'Unmute my mic' : 'Mute my mic', () => {
      muted = !muted;
      for (const t of mic.getAudioTracks()) t.enabled = !muted;
      draw();
    });
    mine.setAttribute('aria-pressed', muted);
    box.replaceChildren(mine, button('Leave voice', () => stop()), ...others.map(([s, i]) => {
      const state = peers.get(i)?.pc.connectionState;
      const b = button(`${silenced.has(i) ? 'Unmute' : 'Mute'} ${s.name}${state === 'connected' ? '' : state === 'failed' ? ' (no connection)' : ' (connecting)'}`, () => {
        silenced[silenced.has(i) ? 'delete' : 'add'](i);
        if (peers.has(i)) peers.get(i).audio.muted = silenced.has(i);
        draw();
      });
      return b;
    }), ...(others.length ? [] : [line('You are in voice. Waiting for others to join.')]));
  }

  return {
    get open() { return !!mic && !muted; },
    get joined() { return !!mic; },
    update(v) { view = v; if (supported) connect(); draw(); },
    signal,
    volume(v) { loud = v; for (const p of peers.values()) p.audio.volume = v; },
    reset() { stop(false); view = null; silenced.clear(); draw(); },
  };
}
