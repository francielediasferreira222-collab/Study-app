'use strict';
const app=document.getElementById('app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COLORS=['#F1B5C6','#E58FA9','#E9D3C7','#D4B39A','#F6CFC4','#C9A3A8'];
const prog=t=>t.length?Math.round(100*t.filter(x=>x.done).length/t.length):0;

/* ---------- Banco de dados (IndexedDB) ---------- */
const DB={db:null,
open(){return new Promise((ok,no)=>{const r=indexedDB.open('studyapp',2);
 r.onupgradeneeded=()=>{const d=r.result,mk=(n,i)=>{if(!d.objectStoreNames.contains(n)){const o=d.createObjectStore(n,{keyPath:'id',autoIncrement:true});if(i)o.createIndex(i,i)}};
  mk('subjects');mk('topics','subjectId');mk('notes','subjectId');mk('tasks','date');mk('files','subjectId');
  if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta',{keyPath:'key'});};
 r.onsuccess=()=>{this.db=r.result;ok()};r.onerror=()=>no(r.error)})},
tx(s,m,fn){return new Promise((ok,no)=>{const t=this.db.transaction(s,m),q=fn(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})},
all:function(s){return this.tx(s,'readonly',o=>o.getAll())},
get:function(s,id){return this.tx(s,'readonly',o=>o.get(id))},
put:function(s,v){return this.tx(s,'readwrite',o=>o.put(v))},
del:function(s,id){return this.tx(s,'readwrite',o=>o.delete(id))},
async meta(k){return (await this.get('meta',k))?.value},
setMeta(k,v){return this.put('meta',{key:k,value:v})}};

/* ---------- Utilidades de interface ---------- */
function sheet(title,body,ok,label='Salvar'){
 const o=document.createElement('div');o.className='ov';
 o.innerHTML=`<form class="sheet"><h3>${title}</h3>${body}<div class="row"><button type="button" class="ghost" data-x>Cancelar</button><button class="btn">${label}</button></div></form>`;
 document.body.append(o);const f=o.querySelector('form');
 o.onclick=e=>{if(e.target===o||e.target.hasAttribute('data-x'))o.remove()};
 f.onsubmit=async e=>{e.preventDefault();await ok(new FormData(f));o.remove();route()};
 f.querySelector('input[type=text]')?.focus();
}
const swatches=cur=>`<div class="sw">${COLORS.map(c=>`<label style="background:${c}"><input type="radio" name="color" value="${c}" ${c===cur?'checked':''}><i></i></label>`).join('')}</div>`;
const nameField=(v,p='Nome')=>`<input type="text" name="name" required maxlength="80" value="${esc(v||'')}" placeholder="${p}">`;
async function newNote(sid){const id=await DB.put('notes',{title:'',html:'',text:'',subjectId:sid||null,created:Date.now(),updated:Date.now()});location.hash='#/nota/'+id}
const noteCard=(n,subs)=>{const s=subs.find(x=>x.id===n.subjectId);return `<a class="card" href="#/nota/${n.id}"><b>${esc(n.title||'Sem título')}</b><small>${s?esc(s.name)+' · ':''}${new Date(n.updated).toLocaleDateString('pt-BR')}</small><div class="st" style="margin-top:4px">${esc((n.text||'').slice(0,90))}</div></a>`};
const tabs=a=>`<div class="seg">${[['m','materias','Matérias'],['c','caderno','Caderno'],['k','cronograma','Cronograma']].map(([k,h,l])=>`<a href="#/${h}" class="${a===k?'on':''}">${l}</a>`).join('')}</div>`;

/* ---------- Telas ---------- */
async function vInicio(){
 const [subs,tps,notes,name,tasks]=await Promise.all([DB.all('subjects'),DB.all('topics'),DB.all('notes'),DB.meta('name'),DB.all('tasks')]);
 const hoje=tasks.filter(t=>t.date===iso(new Date())).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),atras=tasks.filter(t=>!t.done&&t.date<iso(new Date())).length;
 const h=new Date().getHours(),g=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
 const d=new Date().toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
 const recent=notes.sort((a,b)=>b.updated-a.updated).slice(0,3);
 app.innerHTML=`<div class="hero"><small>${esc(d)}</small><h1>${g}${name?', '+esc(name):''}</h1>
 ${name?'':`<form id="nf" class="row l" style="flex-wrap:nowrap"><input name="n" placeholder="Como posso te chamar?" required maxlength="30"><button class="btn">Ok</button></form>`}
 <div class="stats"><div><b>${subs.length}</b><small>matérias</small></div><div><b>${tps.filter(t=>t.done).length}/${tps.length}</b><small>tópicos</small></div><div><b>${notes.length}</b><small>anotações</small></div></div></div>
 <div class="row l" style="margin:0 0 4px"><button class="btn" data-a="newsub">Nova matéria</button><button class="ghost" data-a="newnote">Nova anotação</button></div>
 <h2>Hoje</h2>${hoje.map(t=>taskRow(t,subs)).join('')||'<p class="st">Nada planejado para hoje.</p>'}${atras?`<small>${atras} tarefa(s) atrasada(s)</small>`:''}<div class="row l"><a class="ghost" href="#/cronograma">Abrir cronograma</a></div>
 <h2>Matérias em andamento</h2>${subs.length?subs.map(s=>{const t=tps.filter(x=>x.subjectId===s.id),p=prog(t);return `<a class="card" href="#/materia/${s.id}"><span class="dot" style="background:${s.color}"></span><b style="display:inline">${esc(s.name)}</b><div class="meter"><i style="width:${p}%"></i></div><small>${p}% dos tópicos concluídos</small></a>`}).join(''):'<p class="st">Nenhuma matéria ainda. Crie a primeira para começar.</p>'}
 ${recent.length?`<h2>Últimas anotações</h2>${recent.map(n=>noteCard(n,subs)).join('')}`:''}
 <h2>Seus dados</h2><div class="card"><small id="stg"></small><div class="row l"><button class="btn" data-a="export">Exportar backup</button><label class="ghost" style="cursor:pointer">Importar<input type="file" id="imp" accept=".json" hidden></label></div><small>O backup guarda matérias, tópicos, anotações e tarefas. Arquivos anexados não entram nele.</small></div>`;
 navigator.storage?.estimate?.().then(e=>{const p=Math.round(100*e.usage/e.quota),el=document.getElementById('stg');if(el)el.textContent=`Armazenamento usado: ${(e.usage/1048576).toFixed(1)} MB (${p}% do limite do navegador)${p>80?' — quase cheio, exporte um backup e libere espaço.':''}`});
}
async function vMaterias(){
 const [subs,tps,notes]=await Promise.all([DB.all('subjects'),DB.all('topics'),DB.all('notes')]);
 app.innerHTML=`<div class="top"><h1>Matérias</h1><button class="btn" data-a="newsub">Nova</button></div>${tabs('m')}
 ${subs.length?subs.map(s=>{const t=tps.filter(x=>x.subjectId===s.id);return `<a class="card" href="#/materia/${s.id}"><span class="dot" style="background:${s.color}"></span><b style="display:inline">${esc(s.name)}</b><br><small>${t.length} tópicos · ${notes.filter(n=>n.subjectId===s.id).length} anotações</small><div class="meter"><i style="width:${prog(t)}%"></i></div></a>`}).join(''):'<p class="st">Toque em “Nova” para cadastrar sua primeira matéria.</p>'}`;
}
async function vMateria(id){
 const s=await DB.get('subjects',+id);if(!s)return location.hash='#/materias';
 const tps=(await DB.all('topics')).filter(t=>t.subjectId===s.id),notes=(await DB.all('notes')).filter(n=>n.subjectId===s.id),subs=[s],files=await DB.tx('files','readonly',o=>o.index('subjectId').getAll(s.id));
 const row=(t,sub)=>`<div class="tp ${sub?'s':''}"><input type="checkbox" data-a="toggle" data-id="${t.id}" ${t.done?'checked':''}><span class="${t.done?'done':''}">${esc(t.name)}</span>${sub?'':`<button data-a="addsub" data-id="${t.id}" title="Adicionar subtema">+</button>`}<button data-a="deltopic" data-id="${t.id}" title="Excluir">×</button></div>`;
 app.innerHTML=`<div class="top"><a href="#/materias" class="st">‹ Matérias</a><span><button class="ghost" data-a="editsub" data-id="${s.id}">Editar</button><button class="ghost" data-a="delsub" data-id="${s.id}">Excluir</button></span></div>
 <h1><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</h1><div class="meter"><i style="width:${prog(tps)}%"></i></div><small>${prog(tps)}% concluído</small>
 <h2>Tópicos</h2>${tps.filter(t=>!t.parentId).map(t=>row(t)+tps.filter(c=>c.parentId===t.id).map(c=>row(c,1)).join('')).join('')||'<p class="st">Adicione os tópicos desta matéria.</p>'}
 <div class="row l"><button class="btn" data-a="addtopic" data-id="${s.id}">Novo tópico</button></div>
 <h2>Anotações</h2>${notes.map(n=>noteCard(n,subs)).join('')||'<p class="st">Nenhuma anotação nesta matéria.</p>'}
 <div class="row l"><button class="btn" data-a="newnote" data-id="${s.id}">Nova anotação</button><button class="ghost" data-a="newtask" data-id="${s.id}">Nova tarefa</button></div>
 <h2>Materiais</h2>${files.map(f=>`<div class="tp"><span>${esc(f.name)}<br><small>${(f.size/1048576).toFixed(1)} MB</small></span><button data-a="getf" data-id="${f.id}" title="Baixar">↓</button><button data-a="delf" data-id="${f.id}" title="Excluir">×</button></div>`).join('')||'<p class="st">Nenhum arquivo anexado.</p>'}
 <div class="row l"><label class="btn" style="cursor:pointer">Anexar arquivo<input type="file" id="fi" multiple hidden></label></div><small>Limite de 30 MB por arquivo.</small>`;
}
async function vCaderno(){
 const [notes,subs]=await Promise.all([DB.all('notes'),DB.all('subjects')]);notes.sort((a,b)=>b.updated-a.updated);
 app.innerHTML=`<div class="top"><h1>Caderno</h1><button class="btn" data-a="newnote">Nova</button></div>${tabs('c')}<input id="q" type="search" placeholder="Buscar nas anotações"><div id="ls"></div>`;
 const ls=document.getElementById('ls'),draw=()=>{const q=document.getElementById('q').value.toLowerCase();const r=notes.filter(n=>(n.title+' '+n.text).toLowerCase().includes(q));ls.innerHTML=r.map(n=>noteCard(n,subs)).join('')||`<p class="st">${notes.length?'Nada encontrado.':'Nenhuma anotação ainda.'}</p>`};
 document.getElementById('q').oninput=draw;draw();
}
async function vNota(id){
 const n=await DB.get('notes',+id);if(!n)return location.hash='#/caderno';const subs=await DB.all('subjects');
 app.innerHTML=`<div class="top"><a href="${n.subjectId?'#/materia/'+n.subjectId:'#/caderno'}" class="st">‹ Voltar</a><span><span id="st" class="st">Salvo</span> <button class="ghost" id="dn">Excluir</button></span></div>
 <input class="title" id="nt" placeholder="Título" value="${esc(n.title)}"><select id="ns"><option value="">Sem matéria</option>${subs.map(s=>`<option value="${s.id}" ${s.id===n.subjectId?'selected':''}>${esc(s.name)}</option>`).join('')}</select>
 <div class="tools"><button data-c="b">Negrito</button><button data-c="h">Título</button><button data-c="l">Lista</button><button data-c="m">Destaque</button></div>
 <div class="editor" id="ed" contenteditable="true" data-ph="Comece a escrever…">${n.html||''}</div>`;
 const nt=document.getElementById('nt'),ed=document.getElementById('ed'),ns=document.getElementById('ns'),st=document.getElementById('st');
 let t,dirty=false,gone=false;
 const save=async()=>{clearTimeout(t);if(!dirty||gone)return;dirty=false;Object.assign(n,{title:nt.value.trim(),html:ed.innerHTML,text:ed.innerText.trim(),subjectId:ns.value?+ns.value:null,updated:Date.now()});await DB.put('notes',n);st.textContent='Salvo'};
 const mark=()=>{dirty=true;st.textContent='Salvando…';clearTimeout(t);t=setTimeout(save,500)};
 [nt,ed,ns].forEach(e=>e.addEventListener('input',mark));ns.onchange=mark;
 document.querySelector('.tools').onpointerdown=e=>{const c=e.target.dataset.c;if(!c)return;e.preventDefault();ed.focus();
  if(c==='b')document.execCommand('bold');if(c==='l')document.execCommand('insertUnorderedList');
  if(c==='h')document.execCommand('formatBlock',false,document.queryCommandValue('formatBlock')==='h3'?'p':'h3');
  if(c==='m')document.execCommand('hiliteColor',false,'#F9CFDB');mark()};
 document.getElementById('dn').onclick=async()=>{if(!confirm('Excluir esta anotação?'))return;gone=true;await DB.del('notes',n.id);history.back()};
 const flush=()=>{if(document.visibilityState==='hidden')save()};document.addEventListener('visibilitychange',flush);
 leave=async()=>{document.removeEventListener('visibilitychange',flush);await save();if(!gone&&!n.title&&!n.text)await DB.del('notes',n.id)};
}
async function vProgresso(){
 const [subs,tps,notes]=await Promise.all([DB.all('subjects'),DB.all('topics'),DB.all('notes')]);
 app.innerHTML=`<h1>Meu progresso</h1><div class="hero"><div class="stats"><div><b>${prog(tps)}%</b><small>concluído</small></div><div><b>${tps.filter(t=>t.done).length}</b><small>tópicos feitos</small></div><div><b>${notes.length}</b><small>anotações</small></div></div></div>
 <h2>Por matéria</h2>${subs.map(s=>{const t=tps.filter(x=>x.subjectId===s.id);return `<a class="card" href="#/materia/${s.id}"><b>${esc(s.name)}</b><div class="meter"><i style="width:${prog(t)}%"></i></div><small>${t.filter(x=>x.done).length} de ${t.length} tópicos</small></a>`}).join('')||'<p class="st">Cadastre matérias para acompanhar o progresso.</p>'}
 <p class="st">Tempo de estudo, revisões e simulados serão adicionados nas próximas fases.</p>`;
}
const vCriar=async()=>{app.innerHTML=`<h1>Criar material</h1><p class="st">O que você quer criar agora?</p>
 <div class="card" data-a="newnote" style="cursor:pointer"><b>Nova anotação</b><small>Escreva no caderno digital com salvamento automático.</small></div>
 <div class="card" data-a="newsub" style="cursor:pointer"><b>Nova matéria</b><small>Cadastre uma disciplina e seus tópicos.</small></div>
 <h2>Chegam nas próximas fases</h2><div class="soon">Resumos e resumidor de slides · Fase 3</div><div class="soon">Assistente de aulas · Fase 3</div><div class="soon">Flashcards e simulados · Fase 4</div>`};
const vTutor=async()=>{app.innerHTML=`<h1>Tutor IA</h1><div class="card"><b>Chega na Fase 3</b><small>O tutor funcionará em modo assistido: o app prepara o pedido, você usa no Claude gratuito e traz a resposta de volta. Nada disso existe ainda nesta versão.</small></div>`};

/* ---------- Cronograma, backup ---------- */
const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
let wk=0,sel=iso(new Date());
const taskRow=(t,subs,late)=>{const s=subs.find(x=>x.id===t.subjectId);return `<div class="tp"><input type="checkbox" data-a="tt" data-id="${t.id}" ${t.done?'checked':''}><span class="${t.done?'done':''}">${t.time?esc(t.time)+' · ':''}${esc(t.title)}<br><small>${late?new Date(t.date+'T12:00').toLocaleDateString('pt-BR')+' · ':''}${s?esc(s.name):'Sem matéria'}</small></span><button data-a="deltask" data-id="${t.id}" title="Excluir">×</button></div>`};
async function vCronograma(){
 const [tasks,subs]=await Promise.all([DB.all('tasks'),DB.all('subjects')]);
 const base=new Date();base.setDate(base.getDate()-((base.getDay()+6)%7)+wk*7);
 const days=[...Array(7)].map((_,i)=>{const d=new Date(base);d.setDate(base.getDate()+i);return d}),today=iso(new Date());
 const day=tasks.filter(t=>t.date===sel).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),late=tasks.filter(t=>!t.done&&t.date<today).sort((a,b)=>a.date.localeCompare(b.date));
 const f=(d,o)=>d.toLocaleDateString('pt-BR',o);
 app.innerHTML=`<div class="top"><h1>Cronograma</h1><button class="btn" data-a="newtask">Nova</button></div>${tabs('k')}
 <div class="top"><button class="ghost" data-a="wk" data-id="-1">‹</button><small>${f(days[0],{day:'numeric',month:'short'})} a ${f(days[6],{day:'numeric',month:'short'})}</small><button class="ghost" data-a="wk" data-id="1">›</button></div>
 <div class="wk">${days.map(d=>{const k=iso(d),n=tasks.filter(t=>t.date===k&&!t.done).length;return `<button data-a="day" data-d="${k}" class="${k===sel?'on':''}">${f(d,{weekday:'narrow'})}<b>${d.getDate()}</b><i>${n||''}</i></button>`}).join('')}</div>
 ${late.length?`<h2>Atrasadas</h2>${late.map(t=>taskRow(t,subs,1)).join('')}`:''}
 <h2>${f(new Date(sel+'T12:00'),{weekday:'long',day:'numeric',month:'long'})}</h2>${day.map(t=>taskRow(t,subs)).join('')||'<p class="st">Nada planejado para este dia.</p>'}`;
}
const STORES=['subjects','topics','notes','tasks','meta'];
async function exportar(){const o={app:'studyapp',v:2,date:new Date().toISOString()};for(const k of STORES)o[k]=await DB.all(k);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='study-app-backup-'+iso(new Date())+'.json';a.click()}
const clean=h=>{const t=document.createElement('template');t.innerHTML=h;t.content.querySelectorAll('script,iframe,object,embed,style,link,meta').forEach(x=>x.remove());t.content.querySelectorAll('*').forEach(x=>[...x.attributes].forEach(a=>{if(/^on/i.test(a.name)||/javascript:/i.test(a.value))x.removeAttribute(a.name)}));return t.innerHTML};
async function importar(file){
 let o;try{o=JSON.parse(await file.text())}catch{}
 if(!o||o.app!=='studyapp'||!STORES.every(k=>Array.isArray(o[k])))return alert('Este arquivo não é um backup do Study App.');
 if(!confirm('Importar vai substituir as matérias, tópicos, anotações e tarefas atuais. Continuar?'))return;
 for(const k of STORES){await DB.tx(k,'readwrite',x=>x.clear());
  for(const v of o[k]){if(!v||typeof v!=='object'||(k!=='meta'&&!Number.isInteger(v.id))||[v.subjectId,v.parentId].some(x=>x!=null&&!Number.isInteger(x)))continue;
   if(k==='notes')v.html=clean(String(v.html||''));if(k==='subjects'&&!/^#[0-9a-f]{6}$/i.test(v.color))v.color=COLORS[0];await DB.put(k,v)}}
 route()}

/* ---------- Rotas e ações ---------- */
let leave=null;
async function route(){
 if(leave){const l=leave;leave=null;await l()}
 const [,r='inicio',a]=location.hash.slice(1).split('/');
 const V={inicio:vInicio,materias:vMaterias,materia:vMateria,caderno:vCaderno,nota:vNota,cronograma:vCronograma,criar:vCriar,tutor:vTutor,progresso:vProgresso};
 const tab={inicio:0,materias:1,materia:1,caderno:1,nota:1,cronograma:1,criar:2,tutor:3,progresso:4}[r]??0;
 document.querySelectorAll('#nav a').forEach((x,i)=>x.classList.toggle('on',i===tab));
 try{await (V[r]||vInicio)(a);window.scrollTo(0,0)}catch(e){console.error(e);app.innerHTML='<div class="card"><b>Algo deu errado ao abrir esta tela.</b><small>Seus dados continuam salvos. Tente voltar ao início.</small></div>'}
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,id=+el.dataset.id;
 if(a==='newnote')return newNote(id||null);
 if(a==='newsub')return sheet('Nova matéria',nameField()+swatches(COLORS[0]),f=>DB.put('subjects',{name:f.get('name').trim(),color:f.get('color')||COLORS[0],created:Date.now()}));
 if(a==='editsub'){const s=await DB.get('subjects',id);return sheet('Editar matéria',nameField(s.name)+swatches(s.color),f=>DB.put('subjects',{...s,name:f.get('name').trim(),color:f.get('color')||s.color}))}
 if(a==='delsub'){if(!confirm('Excluir esta matéria e seus tópicos? As anotações serão mantidas, sem matéria.'))return;
  for(const t of (await DB.all('topics')).filter(t=>t.subjectId===id))await DB.del('topics',t.id);
  for(const n of (await DB.all('notes')).filter(n=>n.subjectId===id))await DB.put('notes',{...n,subjectId:null});
  for(const f of await DB.tx('files','readonly',o=>o.index('subjectId').getAllKeys(id)))await DB.del('files',f);
  for(const t of (await DB.all('tasks')).filter(t=>t.subjectId===id))await DB.put('tasks',{...t,subjectId:null});
  await DB.del('subjects',id);location.hash='#/materias';return}
 if(a==='addtopic')return sheet('Novo tópico',nameField(),f=>DB.put('topics',{subjectId:id,parentId:null,name:f.get('name').trim(),done:false}));
 if(a==='addsub'){const p=await DB.get('topics',id);return sheet('Novo subtema',nameField(),f=>DB.put('topics',{subjectId:p.subjectId,parentId:p.id,name:f.get('name').trim(),done:false}))}
 if(a==='toggle'){const t=await DB.get('topics',id);t.done=el.checked;await DB.put('topics',t);return route()}
 if(a==='deltopic'){if(!confirm('Excluir este tópico (e seus subtemas)?'))return;
  for(const t of (await DB.all('topics')).filter(t=>t.parentId===id))await DB.del('topics',t.id);await DB.del('topics',id);route()}
 if(a==='newtask'){const subs=await DB.all('subjects');return sheet('Nova tarefa',nameField('','O que estudar?')+`<input type="date" name="date" required value="${sel}"><input type="time" name="time"><select name="subject"><option value="">Sem matéria</option>${subs.map(s=>`<option value="${s.id}" ${s.id===id?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`,f=>DB.put('tasks',{title:f.get('name').trim(),date:f.get('date'),time:f.get('time'),subjectId:f.get('subject')?+f.get('subject'):null,done:false}))}
 if(a==='tt'){const t=await DB.get('tasks',id);t.done=el.checked;await DB.put('tasks',t);return route()}
 if(a==='deltask'){if(!confirm('Excluir esta tarefa?'))return;await DB.del('tasks',id);return route()}
 if(a==='wk'){wk+=id;return route()}
 if(a==='day'){sel=el.dataset.d;return route()}
 if(a==='export')return exportar();
 if(a==='getf'){const f=await DB.get('files',id),l=document.createElement('a');l.href=URL.createObjectURL(f.blob);l.download=f.name;l.click();return}
 if(a==='delf'){if(!confirm('Excluir este arquivo?'))return;await DB.del('files',id);return route()}
});
document.addEventListener('submit',async e=>{if(e.target.id!=='nf')return;e.preventDefault();await DB.setMeta('name',new FormData(e.target).get('n').trim());route()});
document.addEventListener('change',async e=>{
 if(e.target.id==='imp'){const f=e.target.files[0];e.target.value='';if(f)await importar(f);return}
 if(e.target.id!=='fi')return;const sid=+location.hash.split('/')[2];
 for(const f of e.target.files){if(f.size>30*1048576){alert('“'+f.name+'” passa de 30 MB e não foi anexado.');continue}
  try{await DB.put('files',{subjectId:sid,name:f.name,type:f.type,size:f.size,blob:f,added:Date.now()})}catch{alert('Sem espaço para guardar “'+f.name+'”. Exporte um backup e libere espaço.')}}
 route()});
window.addEventListener('hashchange',route);
(async()=>{
 try{await DB.open();navigator.storage?.persist?.()}catch(e){app.innerHTML='<div class="card"><b>Não foi possível abrir o armazenamento do navegador.</b><small>Verifique se a navegação anônima está desligada e recarregue.</small></div>';return}
 if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(console.warn);
 route();
})();
