// Videollamada directa entre las dos mesas (WebRTC).
export function llamada(nube) {
  const $ = i => document.getElementById(i), { sid, room, send } = nube;
  const other = { es: 'ch', ch: 'es' };
  let seat = null, mainTab = true, rid = null, rp = null, bySignal = 0, pc = null, making = false, ignore = false;
  let av = new MediaStream(), cam = null, mic = null, scr = null, streams = new Map(), senders = new Map(), chain = Promise.resolve();
  const say = t => { $('callmsg').textContent = t; };

  function drop() { if (pc) { pc.onnegotiationneeded = pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null; pc.close(); } pc = null; senders.clear(); streams.clear(); making = ignore = false; }
  function push() { // pone en la conexión lo que tengo encendido y quita lo que no
    if (!pc) return;
    const want = new Map([[cam, av], [mic, av], [scr?.getVideoTracks()[0], scr], [scr?.getAudioTracks()[0], scr]].filter(x => x[0]));
    for (const [t, s] of senders) if (!want.has(t)) { pc.removeTrack(s); senders.delete(t); }
    for (const [t, s] of want) if (!senders.has(t)) senders.set(t, pc.addTrack(t, s));
  }
  function connect(id) {
    if (id === rid && pc) return;
    drop(); rid = id; if (!id) { say(''); return; }
    const p = pc = new RTCPeerConnection({ iceServers: nube.ice });
    p.onnegotiationneeded = async () => { try { making = true; await p.setLocalDescription(); send(id, { sdp: p.localDescription }); } catch (e) { console.error(e); } finally { making = false; } };
    p.onicecandidate = e => { if (e.candidate) send(id, { ice: e.candidate }); };
    p.ontrack = e => { const s = e.streams[0]; if (s) { streams.set(s.id, s); e.track.onunmute = draw; } draw(); };
    p.onconnectionstatechange = () => {
      const s = p.connectionState;
      if (s === 'failed') { say('El vídeo no consigue conectar entre vuestras redes. Probad los dos con wifi.'); if (sid < id) p.restartIce(); }
      else say(s === 'connecting' ? 'Conectando la llamada…' : s === 'disconnected' ? 'La llamada va mal. Intentando recuperarla…' : '');
    };
    push(); draw();
  }
  async function signal(from, m) {
    if (!mainTab) return;
    if (from !== rid) { if (rp && rid && pc?.connectionState === 'connected') return; bySignal = Date.now(); connect(from); }
    const p = pc, polite = sid > from;
    try {
      if (m.sdp) {
        const clash = m.sdp.type === 'offer' && (making || p.signalingState !== 'stable');
        ignore = !polite && clash; if (ignore) return;
        await p.setRemoteDescription(m.sdp);
        if (m.sdp.type === 'offer') { await p.setLocalDescription(); send(from, { sdp: p.localDescription }); }
      } else if (m.ice) { try { await p.addIceCandidate(m.ice); } catch (e) { if (!ignore) throw e; } }
    } catch (e) { console.error(e); }
  }
  nube.onSignal((f, m) => { chain = chain.then(() => signal(f, m)); });

  const newest = l => l.reduce((a, b) => !a || (b.presence.start || 0) > (a.presence.start || 0) ? b : a, null);
  room.onPeers(({ peers }) => {
    seat = peers.find(p => p.peer === sid)?.presence.seat || null;
    mainTab = !seat || newest(peers.filter(p => p.presence.seat === seat))?.peer === sid;
    const t = seat && mainTab ? newest(peers.filter(p => p.presence.seat === other[seat])) : null;
    if (t) { rp = t.presence; connect(t.peer); }
    else if (pc?.connectionState !== 'connected' && Date.now() - bySignal > 10000 || !mainTab) { rp = null; connect(null); }
    draw();
  });

  const show = (v, s) => { if (v.srcObject !== s) { v.srcObject = s; } if (s && v.paused) v.play().catch(() => { if (v === $('ear')) $('hear').hidden = false; }); };
  function draw() {
    const far = seat && other[seat], rs = rp && streams.get(rp.av), rscr = rp?.scr && streams.get(rp.scr);
    for (const s of ['es', 'ch']) {
      const me = s === seat, st = me ? (cam ? av : null) : s === far && rp?.cam ? rs : null;
      $('v-' + s).hidden = !st; $('v-' + s).classList.toggle('mirror', me); show($('v-' + s), st || null);
      const m = me ? mic : s === far && rp?.mic; $('mic-' + s).textContent = m ? 'micro encendido' : 'micro apagado';
    }
    show($('ear'), rs || null); if (!rs) $('hear').hidden = true;
    const sc = rscr || scr; $('screen').hidden = !sc; $('screenT').textContent = rscr ? 'Pantalla de tu socio' : 'Estás compartiendo tu pantalla'; show($('v-screen'), sc || null);
    $('bMic').textContent = mic ? 'Apagar micro' : 'Encender micro'; $('bCam').textContent = cam ? 'Apagar cámara' : 'Encender cámara'; $('bScr').textContent = scr ? 'Dejar de compartir' : 'Compartir pantalla';
    for (const [b, x] of [['bMic', mic], ['bCam', cam], ['bScr', scr]]) $(b).classList.toggle('on', !!x);
  }
  const sync = () => { push(); room.presence({ av: av.id, cam: !!cam, mic: !!mic, scr: scr?.id || null }); draw(); };
  const guard = f => async e => {
    if (!seat) { say('Elige primero tu puesto.'); return; }
    if (!mainTab) { say('Tienes la oficina abierta en otra pestaña o aparato más reciente. Usa esa.'); return; }
    const b = e.currentTarget; b.disabled = true; say('');
    try { await f(); } catch (x) { say(x.name === 'NotAllowedError' ? 'Falta permiso. Actívalo en el candado de la barra del navegador.' : x.name === 'NotFoundError' ? 'No se encuentra la cámara o el micro.' : x.name === 'NotReadableError' ? 'Otra aplicación está usando la cámara o el micro.' : 'No se ha podido encender.'); }
    b.disabled = false;
  };
  const off = t => { t.stop(); av.removeTrack(t); };
  $('bCam').onclick = guard(async () => {
    if (cam) { off(cam); cam = null; } else { cam = (await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' } })).getVideoTracks()[0]; av.addTrack(cam); cam.onended = () => { if (cam) { off(cam); cam = null; sync(); } }; }
    sync();
  });
  $('bMic').onclick = guard(async () => {
    if (mic) { off(mic); mic = null; } else { mic = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0]; av.addTrack(mic); mic.onended = () => { if (mic) { off(mic); mic = null; sync(); } }; }
    sync();
  });
  const stopScr = () => { scr?.getTracks().forEach(t => t.stop()); scr = null; sync(); };
  $('bScr').hidden = !navigator.mediaDevices?.getDisplayMedia;
  $('bScr').onclick = guard(async () => {
    if (scr) return stopScr();
    try { scr = await navigator.mediaDevices.getDisplayMedia({ video: true }); } catch (e) { if (e.name === 'NotAllowedError') return; throw e; }
    scr.getVideoTracks()[0].onended = stopScr; sync();
  });
  $('hear').onclick = () => { $('ear').play(); $('hear').hidden = true; };
  for (const i of ['v-es', 'v-ch', 'v-screen']) $(i).onclick = e => { const v = e.currentTarget; if (document.fullscreenElement) document.exitFullscreen(); else if (v.requestFullscreen) v.requestFullscreen().catch(() => {}); else v.webkitEnterFullscreen?.(); };
  room.presence({ av: av.id, cam: false, mic: false, scr: null }); draw();
}
