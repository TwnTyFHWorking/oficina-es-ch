import * as nube from './nube.js';
import { llamada } from './llamada.js';
const $ = i => document.getElementById(i);
async function go(key) {
  $('gate').remove();
  await nube.enter(key, (t, ok) => { $('net').textContent = t; $('net').classList.toggle('ok', ok); });
  const caps = { db: nube.db, room: nube.room, user: { id: async () => null, can: async () => true } };
  window.claude = { use: async n => caps[n] ?? null };
  llamada(nube); await import('./app.js');
}
$('share').onclick = async () => { try { await navigator.clipboard.writeText(nube.link()); $('share').textContent = 'Enlace copiado'; } catch { $('share').textContent = 'No se ha podido copiar'; } setTimeout(() => $('share').textContent = 'Copiar enlace', 2500); };
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([nube.backup()], { type: 'application/json' })); a.download = 'oficina-copia.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('load').onclick = () => $('file').click();
$('file').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { nube.restore(await f.text()); $('load').textContent = 'Copia cargada'; } catch { $('load').textContent = 'Ese archivo no vale'; } e.target.value = ''; setTimeout(() => $('load').textContent = 'Cargar copia', 2500); };
$('gateF').onsubmit = e => { e.preventDefault(); const k = nube.readKey($('key').value); if (k) go(k); else $('gateT').textContent = 'Ese enlace no es correcto. Tiene que ser el enlace privado completo.'; };
const k = nube.readKey(); if (k) go(k);
