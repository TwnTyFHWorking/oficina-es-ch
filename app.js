{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const PA={es:'España',ch:'Suiza'},Q=['España','Suiza','Los dos'],MON=['EUR','CHF'];
const SEC={
tareas:{t:'Tareas',one:'tarea',f:[['titulo','Tarea','text',1],['quien','Quién la hace',Q],['fecha','Para cuándo','date'],['estado','Estado',['Por hacer','En curso','Hecha']],['notas','Notas','area']]},
productos:{t:'Productos',one:'producto',e:'Apunta aquí cada producto que queráis probar, con lo que cuesta y a cuánto lo venderíais en cada país.',f:[['nombre','Producto','text',1],['enlace','Enlace (https://…)','url'],['estado','Estado',['Idea','Probando','Ganador','Descartado']],['coste','Coste del producto (€)','num'],['env_es','Envío a España (€)','num'],['env_ch','Envío a Suiza (€)','num'],['pvp_es','Precio en España (€)','num'],['pvp_ch','Precio en Suiza (CHF)','num'],['notas','Notas','area']],
 cols:r=>{const c=+r.coste||0,k=rate(),a=r.pvp_es?r.pvp_es-c-(+r.env_es||0):null,b=r.pvp_ch&&k?r.pvp_ch-(c+(+r.env_ch||0))/k:null;return[['Producto',link(r.enlace,r.nombre)],['Estado',esc(r.estado)],['Coste',cash(r.coste,'EUR')],['Precio España',cash(r.pvp_es,'EUR')],['Margen España',marg(a,r.pvp_es,'EUR')],['Precio Suiza',cash(r.pvp_ch,'CHF')],['Margen Suiza',r.pvp_ch&&!k?'Falta el cambio':marg(b,r.pvp_ch,'CHF')]]},
 foot:'El margen es precio menos producto y envío. No descuenta IVA, aduanas, comisiones de pago ni anuncios.'},
proveedores:{t:'Proveedores',one:'proveedor',e:'Guardad aquí los proveedores y cuánto tardan en llegar a cada país.',f:[['nombre','Proveedor','text',1],['enlace','Enlace (https://…)','url'],['contacto','Contacto','text'],['dias_es','Días a España','num'],['dias_ch','Días a Suiza','num'],['nota','Valoración',['Sin probar','Bueno','Regular','Malo']],['notas','Notas','area']],
 cols:r=>[['Proveedor',link(r.enlace,r.nombre)],['Contacto',esc(r.contacto)],['A España',r.dias_es==null?'':esc(r.dias_es)+' días'],['A Suiza',r.dias_ch==null?'':esc(r.dias_ch)+' días'],['Valoración',esc(r.nota)],['Notas',esc(r.notas)]]},
pedidos:{t:'Pedidos',one:'pedido',e:'Cada venta con su país, estado y seguimiento, para que ninguno de los dos pierda un paquete.',f:[['numero','Nº de pedido','text',1],['producto','Producto','text'],['pais','País',['España','Suiza']],['estado','Estado',['Nuevo','Pedido al proveedor','Enviado','En aduana','Entregado','Incidencia','Devuelto']],['fecha','Fecha','date'],['tracking','Nº de seguimiento','text'],['notas','Notas','area']],
 cols:r=>[['Pedido',esc(r.numero)],['Producto',esc(r.producto)],['País',esc(r.pais)],['Estado',r.estado=='Incidencia'?'<span class="late">Incidencia</span>':esc(r.estado)],['Fecha',day(r.fecha)],['Seguimiento',esc(r.tracking)],['Notas',esc(r.notas)]],foot:'No pongáis direcciones ni teléfonos de clientes aquí: con el número de pedido basta.'},
anuncios:{t:'Anuncios',one:'anuncio',e:'Lo que gasta y lo que vende cada campaña, para saber cuál cortar y cuál subir.',f:[['nombre','Campaña','text',1],['enlace','Enlace (https://…)','url'],['red','Plataforma',['TikTok','Meta','Google','Otra']],['pais','País',Q],['moneda','Moneda',MON],['gasto','Gasto','num'],['ventas','Ventas','num'],['estado','Estado',['Preparando','Activo','Pausado']],['notas','Notas','area']],
 cols:r=>[['Campaña',link(r.enlace,r.nombre)],['Plataforma',esc(r.red)],['País',esc(r.pais)],['Gasto',cash(r.gasto,r.moneda)],['Ventas',cash(r.ventas,r.moneda)],['ROAS',r.gasto>0&&r.ventas!=null?num(r.ventas/r.gasto):''],['Estado',esc(r.estado)]],foot:'ROAS es ventas divididas entre gasto: 2 significa 2 € vendidos por cada euro en anuncios.'},
cuentas:{t:'Cuentas',one:'movimiento',e:'Apuntad cada gasto e ingreso y quién lo ha puesto. Los totales salen solos.',f:[['concepto','Concepto','text',1],['tipo','Tipo',['Gasto','Ingreso']],['importe','Importe','num',1],['moneda','Moneda',MON],['quien','Quién paga o cobra',Q],['fecha','Fecha','date'],['cat','Categoría',['Producto','Envío','Anuncios','Herramientas','Ventas','Impuestos','Otros']],['notas','Notas','area']],
 cols:r=>[['Concepto',esc(r.concepto)],['Categoría',esc(r.cat)],['Importe',(r.tipo=='Gasto'?'−':'+')+cash(r.importe,r.moneda)],['Quién',esc(r.quien)],['Fecha',day(r.fecha)],['Notas',esc(r.notas)]]},
chat:{t:'Chat'}};
const K=Object.keys(SEC),D=Object.fromEntries(K.map(k=>[k,[]])),ready={};
let db,room,uid=null,seat=null,seats={},cur='tareas',aj={},peers=[],edit=null,orig={},find='',ro=false,draft='',undo,tt;
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch{return null}};
let seen=+store('of-seen')||0;
const num=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(n);
const cash=(n,m)=>n==null||n===''||!isFinite(n)?'':new Intl.NumberFormat('es-ES',{style:'currency',currency:m=='CHF'?'CHF':'EUR'}).format(n);
const marg=(v,p,m)=>v==null?'':`<span class="${v<0?'late':''}"><b>${cash(v,m)}</b> (${Math.round(v/p*100)} %)</span>`;
const rate=()=>+aj.eur>0?+aj.eur:0;
const link=(u,t)=>/^https:\/\//.test(u||'')?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:`<b>${esc(t)}</b>`;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const day=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4):'';
const nm=s=>seats[s]?.name||PA[s]||'Alguien';
const dotq=q=>q=='España'?'<i class="dot es"></i>':q=='Suiza'?'<i class="dot ch"></i>':'<i class="dot es"></i><i class="dot ch"></i>';
const who=q=>q=='España'?nm('es'):q=='Suiza'?nm('ch'):'Los dos';
const msg=t=>$('msg').textContent=t;
function toast(t,u){$('toast').hidden=false;$('toast').firstChild.textContent=t;$('toast').lastChild.hidden=!u;undo=u;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,7000)}
const fail=e=>toast(e?.code=='invalid_argument'?'No se ha guardado. Puede que ese elemento ya no exista.':e?.code=='quota_exceeded'?'La oficina está llena: borra cosas antiguas.':'No se ha guardado. Prueba otra vez.');
const can=()=>{if(!db){toast('Todavía no hay conexión con los datos.');return false}return true};

function people(){for(const s of['es','ch']){const here=peers.filter(p=>p.presence?.seat===s),on=here.length>0||(seat==s&&!room);$('seat-'+s).classList.toggle('on',on);$('n-'+s).textContent=nm(s)+(seat==s?' (tú)':'');$('i-'+s).textContent=nm(s).slice(0,1).toUpperCase();const sec=here[0]?.presence?.sec;$('s-'+s).textContent=on?(SEC[sec]?'en '+SEC[sec].t:'en la oficina'):seats[s]?'fuera de la oficina':'sin ocupar'}
$('meBtn').textContent=seat?nm(seat)+', '+PA[seat]:'Elegir mi puesto';nav()}
function count(k){return k=='tareas'?D.tareas.filter(r=>r.estado!='Hecha').length:k=='pedidos'?D.pedidos.filter(r=>!['Entregado','Devuelto'].includes(r.estado)).length:k=='chat'?D.chat.filter(m=>m.t>seen&&m.s!=seat).length:0}
function nav(){const n=$('nav');if(!n.children.length)n.innerHTML=K.map(k=>`<a href="#${k}" id="t-${k}"><span>${SEC[k].t}</span></a>`).join('');
for(const k of K){const c=count(k),a=$('t-'+k);a.firstChild.textContent=SEC[k].t+(c?' '+c:'');k==cur?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');a.querySelectorAll('i').forEach(i=>i.remove());for(const s of['es','ch'])if(s!=seat&&peers.some(p=>p.presence?.seat===s&&p.presence?.sec===k)){const i=document.createElement('i');i.className='dot '+s;i.title=nm(s)+' está aquí';a.append(i)}}}

function shell(){const s=SEC[cur];find='';
if(cur=='chat'){$('main').innerHTML='<div class="head"><h2>Chat</h2></div><div id="log" tabindex="0" aria-label="Mensajes"></div><form id="say"><input id="txt" maxlength="2000" autocomplete="off" aria-label="Mensaje" placeholder="Escribe a tu socio"><button class="go">Enviar</button></form>';$('txt').value=draft;$('txt').oninput=e=>draft=e.target.value;$('say').onsubmit=send}
else{$('main').innerHTML=`<div class="head"><h2>${s.t}</h2><input id="find" type="search" placeholder="Buscar" aria-label="Buscar en ${s.t}"><button class="go" id="add">Añadir ${s.one}</button></div>${cur=='productos'||cur=='cuentas'?'<div class="rate"><label for="rate">1 CHF en euros</label><input id="rate" type="number" step="0.0001" min="0" inputmode="decimal"><span class="note">Ponedlo vosotros y actualizadlo de vez en cuando.</span></div>':''}<div id="body"></div>${s.foot?`<p class="note">${s.foot}</p>`:''}`;
$('add').onclick=()=>open(cur,null);$('find').oninput=e=>{find=e.target.value.toLowerCase();body()};
if($('rate'))$('rate').onchange=e=>{if(can())db.doc('ajustes/cambio').set({eur:+e.target.value||null}).catch(fail)}}
body()}
function body(){
if(cur=='chat'){const l=$('log');l.innerHTML=D.chat.length?[...D.chat].reverse().map(m=>`<div class="b ${m.s==seat?'me':''}"><small>${esc(nm(m.s))}, ${new Date(+m.t).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>${esc(m.x)}</div>`).join(''):`<p style="margin:auto">${ready.chat?'Aún no hay mensajes.':'Cargando…'}</p>`;l.scrollTop=l.scrollHeight;if(D.chat[0]&&!document.hidden){seen=Math.max(seen,+D.chat[0].t||0);store('of-seen',seen)}nav();return}
const r=$('rate');if(r&&document.activeElement!==r)r.value=aj.eur??'';
const L=D[cur].filter(x=>!find||Object.values(x).join(' ').toLowerCase().includes(find)),B=$('body'),s=SEC[cur];
if(cur=='tareas'){const E=['Por hacer','En curso','Hecha'];B.innerHTML='<div class="board">'+E.map((e,i)=>{const c=L.filter(x=>(x.estado||E[0])==e).sort((a,b)=>(a.fecha||'9').localeCompare(b.fecha||'9'));return`<section class="col"><h3>${['Por hacer','En curso','Hechas'][i]} (${c.length})</h3>${c.map(x=>`<div class="card"><p>${esc(x.titulo)}</p><div class="meta"><span>${dotq(x.quien)}${esc(who(x.quien))}</span>${x.fecha?`<span class="${i<2&&x.fecha<today()?'late':''}">${day(x.fecha)}</span>`:''}</div>${x.notas?`<div class="meta">${esc(x.notas)}</div>`:''}<div>${i?`<button data-mv="${x.id}" data-to="${E[i-1]}" aria-label="Mover a ${E[i-1]}">←</button>`:''}<button data-ed="${x.id}">Editar</button>${i<2?`<button data-mv="${x.id}" data-to="${E[i+1]}" aria-label="Mover a ${E[i+1]}">→</button>`:''}</div></div>`).join('')||`<p class="note">${ready.tareas?'Nada por aquí.':'Cargando…'}</p>`}</section>`}).join('')+'</div>';return}
if(!D[cur].length){B.innerHTML=`<div class="empty"><p>${ready[cur]?s.e:'Cargando…'}</p></div>`;return}
if(!L.length){B.innerHTML='<div class="empty"><p>Nada coincide con la búsqueda.</p></div>';return}
let top='';if(cur=='cuentas'){const T=(t,m,q)=>D.cuentas.filter(x=>x.tipo==t&&(x.moneda||'EUR')==m&&(!q||x.quien==q)).reduce((a,x)=>a+(+x.importe||0),0);const e=T('Ingreso','EUR')-T('Gasto','EUR'),c=T('Ingreso','CHF')-T('Gasto','CHF'),k=rate();
const put=q=>cash(T('Gasto','EUR',q),'EUR')+' y '+cash(T('Gasto','CHF',q),'CHF');
top=`<div class="sum"><div>Balance en euros<b>${cash(e,'EUR')}</b></div><div>Balance en francos<b>${cash(c,'CHF')}</b></div>${k?`<div>Todo junto en euros<b>${cash(e+c*k,'EUR')}</b></div>`:''}<div>Gastos pagados por ${esc(nm('es'))}<br>${put('España')}</div><div>Gastos pagados por ${esc(nm('ch'))}<br>${put('Suiza')}</div></div>`}
const rows=L.map(x=>[x,s.cols(x)]);B.innerHTML=top+`<table class="stack"><thead><tr>${rows[0][1].map(c=>`<th>${c[0]}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([x,c])=>`<tr>${c.map(y=>`<td data-l="${y[0]}">${y[1]||'–'}</td>`).join('')}<td data-l=""><button data-ed="${x.id}">Editar</button></td></tr>`).join('')}</tbody></table>`}

function open(col,id,vals){const s=SEC[col],r=id?D[col].find(x=>x.id==id):null;if(id&&!r)return;edit={col,id};orig=r||{};
$('dt').textContent=(id?'Editar ':'Añadir ')+s.one;
$('ff').innerHTML=s.f.map(([k,l,t,q])=>{const w=t=='area'||q&&t=='text'||t=='url'?'class="w"':'',a=`id="f-${k}" ${q?'required':''}`;return`<label ${w} for="f-${k}">${l}${Array.isArray(t)?`<select ${a}>${t.map(o=>`<option>${o}</option>`).join('')}</select>`:t=='area'?`<textarea ${a} rows="3"></textarea>`:`<input ${a} type="${t=='num'?'number':t}" ${t=='num'?'step="any" min="0" inputmode="decimal"':'maxlength="500"'} autocomplete="off">`}</label>`}).join('');
for(const[k,,t]of s.f){const v=vals?vals[k]:r?r[k]:k=='quien'&&seat?PA[seat]:k=='fecha'&&col!='tareas'?today():Array.isArray(t)?t[0]:'';if(v!=null)$('f-'+k).value=v}
$('del').hidden=!id;if(!$('dlg').open)$('dlg').showModal()}
const read=()=>{const o={};for(const[k,,t]of SEC[edit.col].f){const v=$('f-'+k).value.trim();o[k]=t=='num'?(v===''?null:+v):v}return o};
const close=()=>{$('dlg').close();edit=null};
$('form').onsubmit=async e=>{e.preventDefault();if(!can())return;const o=read(),{col,id}=edit,b=e.submitter;if(b)b.disabled=true;
try{if(id){const ch={};for(const k in o)if((o[k]??'')!==(orig[k]??''))ch[k]=o[k];if(Object.keys(ch).length)await db.doc(col+'/'+id).update(ch)}else await db.collection(col).add({...o,t:Date.now(),s:seat});close()}catch(x){fail(x)}if(b)b.disabled=false};
$('cancel').onclick=close;$('dlg').oncancel=()=>edit=null;
$('del').onclick=async()=>{if(!can())return;const{col,id}=edit,{id:_,...old}=D[col].find(x=>x.id==id)||orig;try{await db.doc(col+'/'+id).delete();close();toast('Borrado.',()=>db.doc(col+'/'+id).set(old).catch(fail))}catch(x){fail(x)}};
$('toast').lastChild.onclick=()=>{$('toast').hidden=true;undo?.()};
$('main').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.ed)open(cur,b.dataset.ed);if(b.dataset.mv&&can())db.doc('tareas/'+b.dataset.mv).update({estado:b.dataset.to}).catch(fail)};
async function send(e){e.preventDefault();const x=$('txt').value.trim();if(!x||!can())return;if(!seat)return ask();$('txt').value=draft='';try{await db.collection('chat').add({x,s:seat,t:Date.now()})}catch(r){if($('txt')&&!$('txt').value)$('txt').value=draft=x;fail(r)}}

function ask(){$('myname').value=seat?seats[seat]?.name||'':'';if(seat)$('r-'+seat).checked=true;if(!$('who').open)$('who').showModal()}
$('meBtn').onclick=ask;$('whoX').onclick=()=>$('who').close();
$('whoF').onsubmit=async e=>{e.preventDefault();if(!can())return;const s=$('r-es').checked?'es':'ch',o=seats[s];
if(o?.uid&&uid&&o.uid!=uid)return toast('Ese puesto ya es de '+o.name+'. Elige el otro.');
try{await db.doc('mesas/'+s).set({name:$('myname').value.trim(),uid});if(seat&&seat!=s&&seats[seat]?.uid==uid)await db.doc('mesas/'+seat).delete();seat=s;store('of-seat',s);$('who').close();pres();people();if(cur=='chat')body()}catch(x){fail(x)}};
const pres=()=>room?.presence({seat,sec:cur});
function go(){const h=location.hash.slice(1),k=SEC[h]?h:'tareas';if(k!=cur||!$('main').children.length){cur=k;shell();pres();nav()}}
addEventListener('hashchange',()=>{go();const y=$('nav').getBoundingClientRect().top;if(y>innerHeight*.5)$('nav').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
addEventListener('visibilitychange',()=>{if(!document.hidden&&cur=='chat')body()});
function clock(){const d=new Date(),o={timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit'},t=d.toLocaleTimeString('es-ES',o);$('clock').textContent='Madrid y Zúrich, '+t}

async function start(d){clock();setInterval(clock,15000);draft=d?.draft||'';if(d?.sec&&!location.hash&&SEC[d.sec])cur=d.sec,shell();else go();people();
if(d?.form&&!d.form.id&&SEC[d.form.col])open(d.form.col,null,d.form.vals);
let wait=d?.form?.id?d.form:null;const use=n=>window.claude?.use?claude.use(n).catch(()=>null):Promise.resolve(null);
const slow=setTimeout(()=>msg('Los datos tardan en llegar. Seguimos intentándolo.'),10000);
use('room').then(r=>{room=r;if(!r)return;r.onPeers(c=>{peers=c.peers;people()},()=>{peers=[];room=null;people()});pres()});
const[b,u]=await Promise.all([use('db'),use('user')]);
if(!b){clearTimeout(slow);msg('No hay conexión con los datos.');for(const k of K)ready[k]=1;body();return}
db=b;uid=await u?.id?.().catch(()=>null)??null;ro=await u?.can?.('data.write').catch(()=>null)===false;
const ok=s=>{if(!s.metadata.fromCache){clearTimeout(slow);msg(ro?'Solo puedes mirar. Pide al dueño de la oficina que te ponga como Editor.':'')}};
const err=()=>{clearTimeout(slow);msg('Se ha perdido la conexión con los datos. Recarga la página.')};
for(const k of K){const q=k=='chat'?db.collection(k).orderBy('t','desc').limit(150):db.collection(k).orderBy('t','desc');q.onSnapshot(s=>{D[k]=s.docs.map(x=>({...x.data(),id:x.id}));if(!s.metadata.fromCache)ready[k]=1;ok(s);if(k==cur)body();nav();if(wait&&wait.col==k&&D[k].some(x=>x.id==wait.id)){open(k,wait.id,wait.vals);wait=null}},err)}
db.doc('ajustes/cambio').onSnapshot(s=>{aj=s.data()||{};if(cur!='chat')body()},err);
let first=true;db.collection('mesas').onSnapshot(s=>{seats={};s.docs.forEach(x=>seats[x.id]=x.data());
if(!s.metadata.fromCache&&first){first=false;seat=['es','ch'].find(k=>uid&&seats[k]?.uid==uid)||(!uid&&seats[store('of-seat')]?store('of-seat'):null);pres();if(!seat&&!ro&&!$('dlg').open)ask()}
people();if(cur=='tareas'||cur=='cuentas'||cur=='chat')body()},err)}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({sec:cur,draft,form:edit?{...edit,vals:read()}:null}));
hot?.ready?hot.ready(start):start(hot?.data??{});
}
