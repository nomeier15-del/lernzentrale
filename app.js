{
const $=i=>document.getElementById(i),view=$('view');
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ymd=t=>`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
const day=(n=0)=>{const t=new Date();t.setDate(t.getDate()+n);return ymd(t)};
const toD=s=>{const[a,b,c]=s.split('-');return new Date(a,b-1,c)};
const nice=(s,long)=>toD(s).toLocaleDateString('de-DE',long?{weekday:'long',day:'numeric',month:'long'}:{weekday:'short',day:'numeric',month:'numeric'});
const until=s=>Math.round((toD(s)-toD(day()))/864e5);
const NAME={TZ:'Technisches Zeichnen',BWL:'BWL',Chemie:'Chemie und Werkstoffe',TM:'Technische Mechanik',Mathe:'Mathe',IT:'IT'};
const GAP=[1,3,10,21];
/* Verbindung: privates GitHub-Repository, Zugang nur mit dem Schlüssel des Besitzers */
let token='',sha=null;
const b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
async function api(path,o={}){const x=await fetch('https://api.github.com/repos/'+CONFIG.repo+'/contents/'+path.split('/').map(encodeURIComponent).join('/'),{cache:'no-store',...o,headers:{Authorization:'Bearer '+token,Accept:o.accept||'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'}});
  if(!x.ok){const e=new Error('GitHub '+x.status);e.status=x.status;throw e}return x}
const raw=p=>api(p,{accept:'application/vnd.github.raw+json'});
const write=(p,bytes,h,m)=>api(p,{method:'PUT',body:JSON.stringify({message:m,content:b64(bytes),...(h?{sha:h}:{})})}).then(x=>x.json());
let DB,CARD={},EXAM=[];

/* Speicher: L[bereich][id]={...,t}. Der neueste Zeitstempel gewinnt. */
let L={},dirty=new Set(),timer,busy=false;
const mem=()=>'lern-stand';
const keep=()=>{try{localStorage.setItem(mem(),JSON.stringify({L,d:[...dirty]}))}catch{}};
const status=t=>$('sync').textContent=t;
const get=(k,id)=>{const r=L[k]?.[id];return r&&!r.x?r:undefined};
function put(k,id,v){(L[k]??={})[id]={...v,t:Date.now()};dirty.add(k);keep();status('Speichert …');clearTimeout(timer);timer=setTimeout(sync,5000)}
function merge(k,r){let ch=false,up=false;const l=L[k]??={};
  for(const i in r)if(!l[i]||(r[i].t||0)>(l[i].t||0)){l[i]=r[i];ch=true}
  for(const i in l)if(!r[i]||(l[i].t||0)>(r[i].t||0))up=true;
  if(up)dirty.add(k);else dirty.delete(k);return ch}
async function pull(){let r={};
  try{const j=await(await api('progress.json')).json();sha=j.sha;r=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,'')),c=>c.charCodeAt(0))))}
  catch(e){if(e.status!==404)throw e;sha=null}
  let ch=false;for(const k of new Set([...Object.keys(r),...Object.keys(L)]))ch=merge(k,r[k]||{})||ch;return ch}
async function sync(redraw){
  if(busy)return;busy=true;clearTimeout(timer);let ch=false,again=false;
  try{
    ch=await pull();
    for(let n=0;dirty.size;n++){const s=JSON.stringify(L);
      try{const j=await write('progress.json',new TextEncoder().encode(s),sha,'Fortschritt');sha=j.content.sha;
        if(JSON.stringify(L)===s)dirty.clear();else again=true;break}
      catch(e){if((e.status!==409&&e.status!==422)||n>2)throw e;ch=await pull()||ch}}
    keep();if(!again)status('Fortschritt gespeichert');
  }catch(e){keep();status(e.status===401?'Dein Zugangsschlüssel ist abgelaufen. Melde dich ab und mit einem neuen wieder an.':e.status?'GitHub nimmt gerade nichts an. Dein Fortschritt ist auf diesem Gerät gesichert.':'Offline. Dein Fortschritt wird übertragen, sobald du wieder Internet hast.');timer=setTimeout(sync,30000)}
  busy=false;
  if(again)timer=setTimeout(sync,5000);
  if(ch&&redraw===true&&!(page==='karten'&&(open||last||tried))&&!/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName)){Q=null;draw()}
}

/* Plan */
const when=p=>get('plan',p[0])?.d||p[1],isDone=id=>!!get('plan',id)?.v;
const SUB={TZ:'TZ',Chemie:'Chemie',IT:'IT',TM:'TM',BWL:'BWL',Mathe:'Mathe'};
function block(p,late){
  if(!p[2])return `<div class="ex"><h3>${p[4]}</h3><p>${p[5]}</p></div>`;
  const d=when(p),ok=isDone(p[0]);
  return `<div class="it${ok?' done':''}"><label class="ck"><input type="checkbox" data-p="${p[0]}"${ok?' checked':''} aria-label="${esc(p[4])} erledigt"></label><div><h3>${p[4]}</h3><p>${SUB[p[3]]}${late||d!==p[1]?', geplant für '+nice(late?d:p[1]):''}</p><p>${p[5]}</p><details><summary>Verschieben</summary><input type="date" data-m="${p[0]}" value="${d}" min="${day()}" max="2027-02-05" aria-label="Neues Datum"></details></div><span class="h">${p[2]} h</span></div>`}
function itTask(d){const x=DB.DAILY[d];if(!x||!x[1])return'';const id='it-'+d,ok=isDone(id);
  return `<div class="it${ok?' done':''}"><label class="ck"><input type="checkbox" data-p="${id}"${ok?' checked':''} aria-label="Tägliche IT-Aufgabe erledigt"></label><div><h3>15 Minuten IT: ${esc(x[1])}</h3></div><span class="h">0,25 h</span></div>`}
const top=(h,p,x='')=>`<section class="top"><div class="in"><h1>${h}</h1>${p?`<p>${p}</p>`:''}${x}</div></section>`;
function track(){let nx=true;return `<div class="track">${EXAM.map(p=>{const n=until(p[1]);const c=n<0?'past':nx?(nx=false,'nx'):'';return `<div class="${c}"><b class="num${n<1?' w':''}">${n<0?'fertig':n===0?'heute':n}</b><span>${n>0?(n===1?'Tag bis ':'Tage bis '):''}${p[3]}</span><span>${nice(p[1])}</span></div>`}).join('')}</div>`}
/* Stoppuhr: time.run = laufender Block {s: Start oder 0, a: gesammelte ms, f: Fach}, time['e…'] = fertiger Block {m: ms, f, d} */
const two=n=>String(n).padStart(2,'0'),clock=ms=>{const x=Math.max(0,Math.floor(ms/1000));return `${Math.floor(x/3600)}:${two(Math.floor(x/60)%60)}:${two(x%60)}`};
const runT=()=>get('time','run'),runMs=()=>{const x=runT();return x?x.a+(x.s?Date.now()-x.s:0):0};
const entries=()=>Object.keys(L.time||{}).filter(k=>k!=='run'&&get('time',k)).map(k=>[k,get('time',k)]).sort((a,b)=>b[1].d.localeCompare(a[1].d)||b[0].localeCompare(a[0]));
const total=(from,f)=>entries().reduce((n,[,e])=>n+((!from||e.d>=from)&&(!f||e.f===f)?e.m:0),0)+(runT()&&(!f||runT().f===f)?runMs():0);
let fach='',delT='',tNote='';
const fachNow=()=>runT()?.f||fach||DB.PLAN.find(p=>p[2]&&when(p)===day()&&!isDone(p[0]))?.[3]||'IT';
const fopts=v=>Object.keys(NAME).map(k=>`<option value="${k}"${k===v?' selected':''}>${NAME[k]}</option>`).join('');
function tStart(){const x=runT();tNote='';put('time','run',{s:Date.now(),a:x?x.a:0,f:fachNow()})}
function tPause(){const x=runT();if(x?.s)put('time','run',{s:0,a:runMs(),f:x.f})}
function tStop(save){const x=runT(),m=runMs();if(!x)return;put('time','run',{x:1});
  if(!save)tNote='Zeit verworfen.';else if(m<30000)tNote='Unter 30 Sekunden, nicht mitgezählt.';else{put('time','e'+Date.now().toString(36),{m:Math.round(m),f:x.f,d:x.s&&!x.a?ymd(new Date(x.s)):day()});tNote=`${clock(m)} für ${NAME[x.f]} zur Gesamtzeit gezählt.`}}
function uhr(){const x=runT(),f=fachNow(),long=x?.s&&Date.now()-x.s>4*36e5;
  return `<section class="tm"><div class="blk"><p>Dieser Block</p><b class="num" data-clock="run">${clock(runMs())}</b><label for="tf">Fach</label><select id="tf">${fopts(f)}</select>
  <div class="run">${!x?'<button id="ts" class="main">Start</button>':x.s?'<button id="tp" class="main">Pause</button>':'<button id="ts" class="main">Weiter</button>'}${x?'<button id="te">Block fertig</button><button id="tx">Verwerfen</button>':''}</div>${long?'<p class="msg">Die Uhr läuft seit über 4 Stunden. Hast du vergessen, sie zu stoppen? Dann verwirf die Zeit und trag sie unten richtig nach.</p>':''}${tNote?`<p class="msg" role="status">${tNote}</p>`:''}</div>
  <div class="all"><p>Insgesamt gelernt</p><b class="num" data-clock="all">${clock(total())}</b><p>Heute <b data-clock="day">${clock(total(day()))}</b></p><p>Diese Woche <b data-clock="week">${clock(total(monday(day())))}</b></p>
  <details id="nt"><summary>Zeit nachtragen oder löschen</summary><div class="nt"><label for="nf">Fach</label><select id="nf">${fopts(f)}</select><label for="nm">Minuten</label><input id="nm" type="number" inputmode="numeric" min="1" max="900"><label for="nd">Tag</label><input id="nd" type="date" value="${day()}" max="${day()}"><button id="na">Nachtragen</button></div>
  <ul class="tl">${entries().slice(0,10).map(([k,e])=>`<li><span>${nice(e.d)} ${e.f}</span><span>${clock(e.m)}</span><button class="link" data-td="${k}">${delT===k?'Wirklich löschen?':'Löschen'}</button></li>`).join('')}</ul></details></div></section>`}
const tBar=()=>{const x=runT(),b=$('tbar');b.hidden=!x||page==='heute';b.innerHTML=b.hidden?'':`<a href="#heute">${x.f} <b data-clock="run">${clock(runMs())}</b></a><button id="${x.s?'tp':'ts'}">${x.s?'Pause':'Weiter'}</button><button id="te">Block fertig</button>`};
setInterval(()=>{if(!DB||document.hidden||!runT()?.s)return;document.querySelectorAll('[data-clock]').forEach(e=>{const c=e.dataset.clock,v=clock(c==='run'?runMs():c==='all'?total():total(c==='day'?day():monday(day())));if(e.textContent!==v)e.textContent=v})},500);
function tClick(b){const i=b.id;if(i==='ts')tStart();else if(i==='tp')tPause();else if(i==='te')tStop(1);else if(i==='tx')tStop(0);
  else if(i==='na'){const m=+$('nm').value,d=$('nd').value;if(!(m>0&&m<=900)||!d||d>day()){$('nm').focus();return true}put('time','e'+Date.now().toString(36),{m:m*6e4,f:$('nf').value,d});tNote=`${m} Minuten nachgetragen.`}
  else if(b.dataset.td){if(delT!==b.dataset.td)delT=b.dataset.td;else{put('time',delT,{x:1});delT=''}}
  else return false;
  if(page==='heute'){const o=$('nt')?.open,y=scrollY;draw();if(o)$('nt').open=true;scrollTo(0,y)}else tBar();return true}

/* Wochenkalender: sel = gewählter Tag */
let sel=day();
const plus=(s,n)=>{const d=toD(s);d.setDate(d.getDate()+n);return ymd(d)},monday=s=>plus(s,-((toD(s).getDay()+6)%7));
function week(){const m=monday(sel),t=day(),ds=[...Array(7)].map((_,i)=>plus(m,i)),sh=d=>toD(d).toLocaleDateString('de-DE',{day:'numeric',month:'numeric'});
  const sum=DB.PLAN.filter(p=>ds.includes(when(p))).reduce((n,p)=>n+p[2],0);
  return `<div class="wh"><h2>Woche ${sh(ds[0])} bis ${sh(ds[6])}</h2><div><button data-w="-7" aria-label="Vorige Woche">‹</button><button data-w="0">Heute</button><button data-w="7" aria-label="Nächste Woche">›</button></div></div>
  <p class="ws">${sum?sum+' Stunden geplant':'Keine Lernblöcke in dieser Woche'}</p>
  <div class="week">${ds.map(d=>{const b=DB.PLAN.filter(p=>when(p)===d),x=DB.DAILY[d]?.[1];
    return `<button class="d${d===t?' now':''}${d<t?' gone':''}" data-d="${d}" aria-pressed="${d===sel}"><b>${toD(d).toLocaleDateString('de-DE',{weekday:'short'}).replace('.','')} <span>${toD(d).getDate()}</span></b><div>${b.map(p=>p[2]?`<i class="s-${p[3]}${isDone(p[0])?' ok':''}"><u>${p[3]}</u> ${p[2]} h<small>${p[4]}</small></i>`:`<i class="s-ex"><u>Prüfung ${p[3]}</u></i>`).join('')}${x?`<i class="s-min${isDone('it-'+d)?' ok':''}">IT 15 Min.</i>`:''}${!b.length&&!x?'<em>frei</em>':''}</div></button>`}).join('')}</div>`}
function heute(){
  const t=day(),L1=DB.PLAN.filter(p=>when(p)===t),SL=DB.PLAN.filter(p=>when(p)===sel),late=DB.PLAN.filter(p=>p[2]&&when(p)<t&&!isDone(p[0]));
  const h=L1.reduce((s,p)=>s+p[2],0),ls=live(),rT=revToday(),rs=ls.map(s=>[s,rT.filter(c=>c[1]===s).length,need(s),done(s)]).filter(x=>x[1]||x[2]||x[3]),nR=sum(rs,x=>x[1]),nN=sum(rs,x=>x[2]);
  const nd=[...new Set(DB.PLAN.map(when))].filter(d=>d>t).sort()[0];
  const cards=`<h2>Karteikarten heute</h2>${nR+nN?`<div class="go two"><div><p class="num">${nR}</p><p>wiederholen</p>${nR?'<a href="#karten" data-today="due"><button class="main" tabindex="-1">Wiederholen</button></a>':''}</div><div><p class="num">${nN}</p><p>neue lernen${(o=>o?`, davon ${o} von den letzten Tagen`:'')(sum(ls,older))}</p>${nN?'<a href="#karten" data-today="new"><button class="main" tabindex="-1">Neue lernen</button></a>':''}</div></div>`:`<p>${rs.length?'Alles geschafft für heute.':'Heute sind keine Karten dran.'}</p>`}${rs.length?`<table class="kt"><thead><tr><th>Stapel</th><th>Wiederholen</th><th>Neu</th></tr></thead><tbody>${rs.map(x=>`<tr><td><a href="#karten" data-s="${x[0]}">${stack(x[0])[1]}</a></td><td>${x[1]}</td><td>${x[2]}</td></tr>`).join('')}</tbody></table>`:''}`;
  const todo=SL.map(p=>block(p)).join('')+itTask(sel);
  return top(nice(t,1),h?`${h} Stunden geplant`:'Heute steht kein Lernblock im Plan.',track())+`<div class="body"><div class="in">
  ${uhr()}${week()}<div id="tag"><h2>${sel===t?'Heute dran':nice(sel,1)}</h2>${todo||'<p>An diesem Tag steht nichts im Plan.</p>'}</div>${cards}
  ${late.length?`<h2>Noch offen von vorher</h2>${late.map(p=>block(p,1)).join('')}`:''}
  ${nd&&sel===t?`<h2>Als Nächstes: ${nice(nd,1)}</h2>${DB.PLAN.filter(p=>when(p)===nd).map(p=>block(p)).join('')}`:''}</div></div>`}
let filt='*',old=false;
function plan(){
  const t=day(),all=DB.PLAN.filter(p=>filt==='*'||p[3]===filt),days=[...new Set([...all.map(when),...(filt==='*'||filt==='IT'?Object.keys(DB.DAILY).filter(d=>DB.DAILY[d][1]):[])])].sort(),past=days.filter(d=>d<t);
  const ok=all.filter(p=>p[2]&&isDone(p[0])).length,tot=all.filter(p=>p[2]).length;
  return top('Lernplan',`${ok} von ${tot} Blöcken erledigt`,`<div class="ctl" style="margin-top:16px"><label>Fach<select id="pf"><option value="*">Alle Fächer</option>${Object.keys(NAME).map(k=>`<option value="${k}"${filt===k?' selected':''}>${NAME[k]}</option>`).join('')}</select></label></div>`)+`<div class="body"><div class="in">${past.length?`<button id="old">${old?'Vergangene Tage ausblenden':'Vergangene Tage zeigen'}</button>`:''}${days.filter(d=>old||d>=t).map(d=>`<h2>${nice(d,1)}</h2>${all.filter(p=>when(p)===d).map(p=>block(p)).join('')}${filt==='*'||filt==='IT'?itTask(d):''}`).join('')}${planEnd()}</div></div>`}

/* Lernen: Tagesablauf. Eigene Fassung in days[Datum], sonst vorbereitete in DB.DAYS, sonst automatisch aus dem Plan */
const mm=t=>{const[a,b]=t.split(':');return a*60+ +b},hh=m=>`${two(Math.floor(m/60)%24)}:${two(m%60)}`,nowM=()=>{const t=new Date();return t.getHours()*60+t.getMinutes()};
const dur=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':''),r5=n=>Math.round(n/5)*5;
function auto(d,only){const it=[],mat=DB.MAT||{};let run=0,tot=0;
  const brk=(m,t,x)=>{if(it.length&&it.at(-1).k!=='pause')it.push({m,k:'pause',t,x});run=0};
  const add=o=>{if(run>=80||(run&&run+o.m>110)){if(tot>=210){brk(60,'Große Pause','Essen, rausgehen');tot=-999}else brk(15,'Pause')}it.push(o);run+=o.m;tot+=o.m};
  const n=only?0:d===day()?revToday().length:d>day()&&d<'2027-02-05'?(d<'2027-01-07'?150:90):0;
  if(n)add({m:Math.max(10,Math.min(80,Math.ceil(n/15)*5)),t:'Wiederholen: was heute fällig ist',x:'Erst wiederholen, dann Neues.',l:[['due']]});
  for(const p of DB.PLAN.filter(p=>p[2]&&when(p)===d&&(!only||p[0]===only))){
    const m=mat[p[0]]||{},c=(m.c||[]).map(x=>['c',...x]),a=(m.a||[]).map(x=>['c',...x]),f=(m.p||[]).map(x=>['p',...x]),T=p[2]*60;
    const o=(min,t,x,l)=>add({m:min,f:p[3],b:p[0],t,x,l});
    if(run>=50)brk(15,'Pause');
    if(m.k==='klausur'){const k=m.m||90,w=Math.max(30,r5((T-k)/2));
      o(k,p[4],'Handy weg, nur erlaubte Hilfsmittel, Zeit stoppen.',a.length?a:f);brk(15,'Pause');o(w,'Auswerten und Fehlerliste schreiben',p[5],f);
      if(T-k-w>=20)o(T-k-w,'Falsche Aufgaben noch einmal rechnen','Ohne in die Lösung zu schauen.',f.concat(c))}
    else if(p[3]==='IT'){const k=c.length?(p[2]>2?40:25):0,h=r5((T-k)/2);
      if(k)o(k,'Karten: '+p[4].replace(/^Python: /,''),'Neue Karten zum Thema, bei Bedarf in die Folien schauen.',c.concat(f));
      o(h,'Aufgaben selbst programmieren',p[5],a);o(T-k-h,'Weiter mit den Aufgaben','Was offen bleibt, machst du beim nächsten Mal zuerst.',a)}
    else{const L4=p[2]>2?[60,85,65,30]:p[2]<2?[25,35,0,0]:[45,55,0,20];
      o(L4[0],p[4],p[5],f.length?f:c);o(L4[1],'Aufgaben dazu selbst rechnen oder zeichnen',p[5],f.length?f:c);
      if(L4[2])o(L4[2],'Weiter mit den Aufgaben','Fehler sofort in die Notizen unter „Fächer“ schreiben.',f);
      if(L4[3])o(L4[3],c.length?'Karten zum Thema':'Zusammenfassen',c.length?'Erst die neuen, dann die schwierigen.':'Das Wichtigste auf eine halbe Seite schreiben.',c)}}
  const nn=only||d<day()?0:newFor(d).length;if(nn)add({m:Math.max(10,Math.min(60,Math.ceil(nn*.15)*5)),t:'Neue Karten für heute',x:'Was du schon in den Blöcken gelernt hast, fällt hier weg.',l:[['neu']]});
  const x=only?null:DB.DAILY[d];if(x?.[1])add({m:15,f:'IT',b:'it-'+d,t:'15 Minuten IT',x:x[1],l:[['c','itP','*','hard'],['c','itA','*']]});
  return it.map((o,i)=>({i:(only?only+'-':'x')+i,...o}))}
let autoC={};
const ids=d=>DB.PLAN.filter(p=>p[2]&&when(p)===d).map(p=>p[0]);
/* Festen Ablauf an verschobene, gestrichene und neue Blöcke anpassen */
function fit(d,items,known){let r=items.filter(o=>{const p=o.b&&DB.ALL.find(p=>p[0]===o.b);return!p||chk(d,o.i)||(!get('plan',p[0])?.o&&when(p)===d)});
  if(r.length<items.length)r=r.filter((o,i)=>o.k!=='pause'||chk(d,o.i)||(i&&r[i-1].k!=='pause'&&i<r.length-1));
  for(const id of ids(d))if(!known.includes(id)&&!isDone(id)&&!items.some(o=>o.b===id)){if(r.length&&r.at(-1).k!=='pause')r.push({i:'pb'+id,m:15,k:'pause',t:'Pause'});r.push(...auto(d,id))}
  return r}
function dayPlan(d){const own=get('days',d),pre=DB.DAYS?.[d],mine=own&&(!pre||own.t>pre.t)?own:null,x=mine?.items?mine:pre,std=DB.ALL.filter(p=>p[1]===d).map(p=>p[0]);
  if(x){const items=fit(d,x.items,x.k||std);let a=x.a;if(a&&!items.some(o=>o.i===a.i)){const n=items.find(o=>!chk(d,o.i));a=n&&{i:n.i,at:a.at}}return{items,s:x.s,a}}
  const sig=d+ids(d).join();if(autoC.d!==sig||autoC.db!==DB)autoC={d:sig,db:DB,items:auto(d)};return{items:autoC.items,s:d>='2027-01-07'&&toD(d).getDay()%6?'14:30':'09:00'}}
const chk=(d,i)=>!!get('dayx',d+'|'+i)?.v;
function times(D){let t=mm(D.s);return D.items.map(o=>{if(D.a?.i===o.i)t=D.a.at;const s=t;t+=o.m;return[s,t]})}
function link(l){
  if(l[0]==='due')return`<a class="mat" href="#karten" data-today="due">Fällige Karten<span>${kn(revToday().length)}</span></a>`;
  if(l[0]==='neu')return`<a class="mat" href="#karten" data-today="new">Neue Karten für heute<span>${kn(sum(live(),need))}</span></a>`;
  if(l[0]==='c'){const[,s,k,m]=l,c=CARD[s].filter(x=>k==='*'||x[2]===k),n=c.filter(isNew).length,h=c.filter(x=>P(x)?.b===0).length,nm=k==='*'?stack(s)[1]:DB.CHAPTERS[s].find(x=>x[0]===k)[1];
    return`<a class="mat" href="#karten" data-s="${s}" data-k="${k}" data-m="${s===AU?(n?'new':'solved'):m||(n?'new':'all')}">${m==='hard'?'Schwierige: ':s==='itA'&&k!=='*'?'Aufgaben ':k==='*'?'':'Karten: '}${nm}<span>${m==='hard'?kn(h):s===AU?(n?n+' offen':'alle erledigt'):m==='all'?kn(c.length):n?n+' neu':'alle gesehen'}</span></a>`}
  const[,f,pg,n]=l,u=open_[f];return u?`<a class="mat" href="${u}#page=${pg}" target="_blank" rel="noopener">${esc(n)}<span>öffnen</span></a>`:`<button class="mat" data-o="${esc(f)}" data-pg="${pg}">${esc(n)}<span>PDF</span></button>`}
let edit=false;
const redraw=()=>{const y=scrollY;draw();scrollTo(0,y)};
/* Genaue Liste je Tag: DB.DET[Block] = {l: durcharbeiten, u: üben, k: danach kannst du} */
let vd='',wo={};
const D0='2026-12-29',D9='2027-02-05';
function newFor(d){const t=day();if(d<t)return[];if(d===t)return live().flatMap(s=>ready(s).slice(0,need(s)));
  const part=(c,n,f,a,b)=>{const u=c.filter(isNew),o=c.length-u.length,g=t=>Math.max(0,f+lin(n,a,b,t)-o);return u.slice(g(plus(d,-1)),g(d))};
  return live().flatMap(s=>kap(s)?DB.CHAPTERS[s].flatMap(([k])=>{const c=CARD[s].filter(x=>x[2]===k);return part(c,c.length,0,...DB.KAP[k])}):DB.NEU[s]?part(CARD[s],CARD[s].length-(DB.NEU[s][2]||0),DB.NEU[s][2]||0,...DB.NEU[s]):[])}
function was(d,now){const B=DB.PLAN.filter(p=>p[2]&&when(p)===d),N=newFor(d),G=[];
  for(const c of N){const g=G.find(x=>x.k===c[2]);g?g.c.push(c):G.push({k:c[2],s:c[1],c:[c]})}
  const ul=(h,a)=>a?.length?`<h4>${h}</h4><ul>${a.map(x=>`<li>${x}</li>`).join('')}</ul>`:'';
  const op=(k,o)=>(wo[d+k]??o)?' open':'';
  return`${B.map((p,i)=>{const D=DB.DET?.[p[0]]||{},ok=isDone(p[0]),f=(DB.MAT?.[p[0]]?.a||[]).filter(x=>x[1]!=='*');
    return`<details class="wb" data-w8="${d+p[0]}"${op(p[0],now?now===p[0]:!i)}><summary><i class="fc s-${p[3]}">${p[3]}</i> ${p[4]}${ok?' <span class="tk">✓</span>':''}<small>${dur(p[2]*60)}</small></summary>
    ${ul('Durcharbeiten',(D.l||[p[5]]).map(esc))}${ul('Üben',D.u?.map(esc))}${f.map(([s,k])=>{const c=CARD[s].filter(x=>x[2]===k);return ul('IT-Aufgaben, '+DB.CHAPTERS[s].find(x=>x[0]===k)[1],c.map(x=>(x[8]?.k==='mc'?'Quizfrage: ':'')+x[4]+(isNew(x)?'':' <span class="tk">✓</span>')))}).join('')}${ul('Danach kannst du',D.k?.map(esc))}</details>`}).join('')}
  ${N.length?`<details class="wb" data-w8="${d}neu"${op('neu',0)}><summary>Neue Karten<small>${d===day()?'':'etwa '}${N.length}</small></summary>${G.map(g=>ul(`${stack(g.s)[1]}, ${DB.CHAPTERS[g.s].find(x=>x[0]===g.k)[1]}: ${g.c.length}`,g.c.map(c=>c[4]))).join('')}</details>`:''}`}
function dnav(d){const b=(t,x,l)=>`<button data-ld="${x}"${x<D0||x>D9?' disabled':''} aria-label="${l}">${t}</button>`;
  return`<div class="dnav">${b('‹',plus(d,-1),'Vorheriger Tag')}<b>${d===day()?'Heute, ':''}${nice(d)}</b>${b('›',plus(d,1),'Nächster Tag')}${d!==day()?`<button data-ld="${day()}">Heute</button>`:''}</div>`}
function other(d){const D=dayPlan(d),T=times(D),h=DB.PLAN.filter(p=>p[2]&&when(p)===d).reduce((n,p)=>n+p[2],0),past=d<day();
  return top('Lernen',h?`${h===1?'1 Stunde':h+' Stunden'} im Plan`:'Keine Blöcke geplant')+`<div class="body"><div class="in">${dnav(d)}${EXAM.filter(p=>p[1]===d).map(p=>block(p)).join('')}
  ${h||newFor(d).length?`<h2>Das lernst du${past?'':' an dem Tag'}</h2>${was(d)}`:''}
  ${D.items.length&&!past?`<h2>So könnte der Tag laufen</h2><p>Die genauen Zeiten machen wir morgens zusammen fest.</p><ol class="day ro">${D.items.map((x,i)=>`<li class="${x.k==='pause'?'pz':''}"><time>${hh(T[i][0])}</time><div><h3>${x.f?`<i class="fc s-${x.f}">${x.f}</i> `:''}${esc(x.t)}</h3>${x.x?`<p class="pt">${esc(x.x)}</p>`:''}${x.l?.some(l=>l[0]==='p'||l[0]==='c')?`<details><summary>Material</summary><div class="mats">${x.l.filter(l=>l[0]==='p'||l[0]==='c').map(link).join('')}</div></details>`:''}</div><span class="h">${dur(x.m)}</span></li>`).join('')}</ol>`:''}</div></div>`}
function lernen(){if(vd&&vd!==day())return other(vd);const d=day(),D=dayPlan(d),T=times(D),cur=D.items.findIndex(o=>!chk(d,o.i)),o=D.items[cur],left=D.items.reduce((n,x)=>n+(x.k==='pause'||chk(d,x.i)?0:x.m),0),on=runT(),my=on?.s&&on.f===o?.f,late=o&&nowM()-T[cur][0]>10,N_=D.items.length;
  const eb=(e,i,t,off)=>`<button data-e="${e}" data-n="${i}"${off?' disabled':''}>${t}</button>`;
  return top('Lernen',N_?(o?`Noch ${dur(left)} Lernzeit, fertig gegen ${hh(T.at(-1)[1])} Uhr`:'Alles geschafft für heute.'):'Heute steht nichts im Plan.')+`<div class="body"><div class="in">${dnav(d)}
  ${EXAM.filter(p=>p[1]===d).map(p=>block(p)).join('')}
  ${o?`<section class="jetzt"><p>${o.k==='pause'?'Jetzt Pause':'Jetzt dran'}, ${hh(T[cur][0])} bis ${hh(T[cur][1])}${o.f?', '+NAME[o.f]:''}</p><h2>${esc(o.t)}</h2>${o.x?`<p class="tx">${esc(o.x)}</p>`:''}${o.l?.length?`<div class="mats">${o.l.map(link).join('')}</div>`:''}
  <div class="run">${o.k==='pause'?(on?.s?'<button id="lp">Uhr anhalten</button>':''):my?`<span class="live">Uhr läuft <b data-clock="run">${clock(runMs())}</b></span>`:`<button id="ls" class="main">Uhr starten</button>`}<button id="ld"${o.k==='pause'||my?' class="main"':''}>${o.k==='pause'?'Pause vorbei':'Fertig, weiter'}</button>${late?'<button id="la">Zeiten ab jetzt neu rechnen</button>':''}</div></section>`:''}
  ${(w=>w.trim()?'<h2>Das lernst du heute</h2>'+w:'')(was(d,o?.b))}
  <div class="wh dh"><h2>Tagesablauf</h2><button id="lb">${edit?'Fertig bearbeitet':'Ablauf anpassen'}</button></div>
  ${edit?`<div class="ctl"><label for="lt0">Beginn<input id="lt0" type="time" value="${D.s}"></label></div><div class="run"><button id="lq">Pause anhängen</button><button id="lz">Vorschlag wiederherstellen</button></div>`:''}
  <ol class="day">${D.items.map((x,i)=>{const ok=chk(d,x.i);return`<li class="${ok?'done ':''}${i===cur?'cur ':''}${x.k==='pause'?'pz':''}"><time>${hh(T[i][0])}</time><label class="ck"><input type="checkbox" data-l="${esc(x.i)}"${ok?' checked':''} aria-label="${esc(x.t)} erledigt"></label><div><h3>${x.f?`<i class="fc s-${x.f}">${x.f}</i> `:''}${esc(x.t)}</h3>${!edit&&x.x&&!ok?`<p class="pt">${esc(x.x)}</p>`:''}${!edit&&x.l?.length?`<details><summary>Material</summary><div class="mats">${(x.l||[]).map(link).join('')}</div></details>`:''}${edit?`<div class="run">${eb('up',i,'Nach oben',!i)}${eb('dn',i,'Nach unten',i===N_-1)}${eb('-',i,'−10 min')}${eb('+',i,'+10 min')}${eb('x',i,'Entfernen')}</div>`:''}</div><span class="h">${dur(x.m)}</span></li>`}).join('')}</ol>
  ${edit?`<h2>Eigenen Schritt hinzufügen</h2><div class="ctl"><label for="lnt">Was<input id="lnt" maxlength="80"></label><label for="lnm">Minuten<input id="lnm" type="number" inputmode="numeric" min="5" max="240" value="30"></label><label for="lnf">Fach<select id="lnf"><option value="">Kein Fach</option>${fopts('')}</select></label></div><div class="run"><button id="lna">Hinzufügen</button></div>`:''}</div></div>`}
function saveDay(f,d=day()){const D=dayPlan(d),n={k:ids(d),items:D.items.map(x=>({...x})),s:D.s,...(D.a?{a:D.a}:{})};f(n);put('days',d,n);redraw()}
function tickStep(i,v){const d=day(),D=dayPlan(d),k=D.items.findIndex(o=>o.i===i),x=D.items[k];if(!x)return;
  if(D.items===autoC.items)put('days',d,{k:ids(d),items:D.items,s:D.s});
  put('dayx',d+'|'+i,{v:v?1:0});
  if(x.b){const all=D.items.filter(o=>o.b===x.b).every(o=>chk(d,o.i));if(all!==isDone(x.b))put('plan',x.b,{...get('plan',x.b),v:all?1:0})}
  if(v&&runT()&&x.f&&runT().f===x.f){const nx=D.items.slice(k+1).find(o=>!chk(d,o.i)&&o.k!=='pause');if(nx?.f!==x.f)tStop(1);else if(D.items[k+1]?.k==='pause')tPause()}
  redraw()}
function lClick(b){if(b.dataset.ld){vd=b.dataset.ld;edit=false;draw();scrollTo(0,0);return true}const i=b.id,d=day(),cur=()=>dayPlan(d).items.find(o=>!chk(d,o.i));
  if(i==='ls'){const o=cur();if(runT()&&o.f&&runT().f!==o.f)tStop(1);if(o.f)fach=o.f;tStart();redraw()}
  else if(i==='lp'){tPause();redraw()}
  else if(i==='ld'){tickStep(cur().i,1);scrollTo(0,0)}
  else if(i==='la'){const o=cur();saveDay(x=>x.a={i:o.i,at:Math.floor(nowM()/5)*5})}
  else if(i==='lb'){edit=!edit;redraw()}
  else if(i==='lq')saveDay(x=>x.items.push({i:'p'+Date.now().toString(36),m:15,k:'pause',t:'Pause'}));
  else if(i==='lz'){put('days',d,{x:1});autoC={};redraw()}
  else if(i==='lna'){const t=$('lnt').value.trim(),m=+$('lnm').value,f=$('lnf').value;if(!t||!(m>=5&&m<=240)){$(t?'lnm':'lnt').focus();return true}saveDay(x=>x.items.push({i:'e'+Date.now().toString(36),m,t,...(f?{f}:{})}))}
  else if(b.dataset.e){const n=+b.dataset.n,e=b.dataset.e;saveDay(x=>{const a=x.items;if(e==='x')a.splice(n,1);else if(e==='+'||e==='-')a[n].m=Math.max(5,a[n].m+(e==='+'?10:-10));else{const k=n+(e==='up'?-1:1);[a[n],a[k]]=[a[k],a[n]]}})}
  else return false;return true}

/* Karten */
const stack=id=>DB.STACKS.find(s=>s[0]===id),ck=s=>'c-'+s,P=c=>get(ck(c[1]),c[0]);
const shuf=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let ord=null,pick=null,hn=0,back=null,S='today',M='',K='*',Q=null,open=false,last=null,find='',tried='';
/* Wiederholen: alles, was heute fällig ist. Neu: Tagesziel = offene Karten / verbleibende Kartentage bis 5 Tage vor der Prüfung */
const exOf=s=>EXAM.find(p=>p[3]===stack(s)[2])[1];
/* IT-Aufgaben macht man einmal: b>0 heißt erledigt, der eigene Code liegt in code[Karte] = {v: Code, p: gewählte Antwort, ok, d}. Sie kommen nie in die Wiederholung */
const AU='itA',isAu=c=>c?.[1]===AU,isNew=c=>isAu(c)?!(P(c)?.b>0):!P(c);
/* Aufgaben und Karten zum Code-Schreiben (c[7]) kommen nur einmal als neu, nie in die Wiederholung */
const once=c=>isAu(c)||!!c[7];
const live=()=>DB.STACKS.map(s=>s[0]).filter(s=>s!==AU&&exOf(s)>=day());
const stacks=()=>S==='today'?live():[S];
const inK=x=>K==='*'||x[2]===K;
const rev=ids=>{const t=day();return ids.flatMap(s=>s===AU?[]:CARD[s].filter(x=>!once(x)&&P(x)&&P(x).d<=t))};
/* „Alles für heute“: höchstens so viele Wiederholungen, die nächste Prüfung und nicht gewusste zuerst */
const cap=()=>{const w=toD(day()).getDay();return day()<'2027-01-07'?999:w>0&&w<6?100:150};
function revToday(){const t=day(),l=live(),n=l.reduce((a,s)=>a+CARD[s].filter(x=>P(x)?.r===t&&P(x).f!==t).length,0);
  return rev(l).sort((a,b)=>exOf(a[1]).localeCompare(exOf(b[1]))||P(a).b-P(b).b).slice(0,Math.max(0,cap()-n))}
const rv=ids=>S==='today'?revToday():rev(ids);
const done=s=>{const t=day();return CARD[s].filter(x=>P(x)?.f===t).length},fresh_=s=>CARD[s].filter(isNew);
/* Neue Karten: DB.NEU[Stapel] = [erster Tag, letzter Tag, vorher schon gelernt] oder je Kapitel DB.KAP[Kapitel] = [erster Tag, letzter Tag]. Jeden Tag kommt eine gleich große Portion dazu. Was liegen bleibt, bleibt liegen und wird aufaddiert */
const kap=s=>DB.KAP&&DB.CHAPTERS[s].some(k=>DB.KAP[k[0]]),left=(t,e)=>Math.max(1,Math.round((toD(e)-toD(t))/864e5)+1);
const ready=s=>kap(s)?fresh_(s).filter(x=>DB.KAP[x[2]][0]<=day()).sort((a,b)=>DB.KAP[a[2]][0].localeCompare(DB.KAP[b[2]][0])):fresh_(s);
const lin=(n,a,b,t)=>t<a?0:t>=b?n:Math.ceil(n*left(a,t)/left(a,b)),seenN=c=>c.filter(x=>!isNew(x)).length;
/* So viele neue Karten sind bis Tag t aufgelaufen und noch nicht gelernt */
function owed(s,t){if(kap(s))return sum(DB.CHAPTERS[s],([k])=>{const c=CARD[s].filter(x=>x[2]===k);return Math.max(0,lin(c.length,...DB.KAP[k],t)-seenN(c))});
  const v=DB.NEU?.[s];if(!v)return 0;const c=CARD[s],b=v[2]||0;return t<v[0]?0:Math.max(0,b+lin(c.length-b,v[0],v[1],t)-seenN(c))}
const need=s=>Math.min(ready(s).length,owed(s,day())),older=s=>Math.min(need(s),owed(s,day(-1)));
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),kn=n=>n+(n===1?' Karte':' Karten');
const pickM=()=>{const i=stacks();M=rv(i).length?'due':'new'};
function fill(){const ids=stacks(),c=ids.flatMap(s=>CARD[s]).filter(x=>K==='*'||x[2]===K);
  Q=M==='all'?(shuf([...c])):M==='hard'?shuf(c.filter(x=>P(x)?.b===0)):M==='due'?shuf(rv(ids).filter(inK)):S==='today'?ids.flatMap(s=>ready(s).slice(0,need(s))):c.filter(isNew);open=false;tried='';res=null;ord=null;pick=null;hn=0}
const sit=c=>P(c)?.b>=(once(c)?1:2);
const tick=c=>c.length&&!c.some(isNew)?' <span class="tk">✓</span>':'';
function karten(){
  if(S==='today'&&!live().length)S='itP';if(!M)pickM();if(S===AU&&!['new','solved','redo'].includes(M))M='new';if(!Q){fill();last=null;if(back){const i=Q.findIndex(x=>x[0]===back.c);if(i>=0){Q.unshift(...Q.splice(i,1));open=!!back.o&&Q[0][8]?.k!=='mc'}back=null}}
  try{localStorage.setItem('lern-wahl',JSON.stringify({S,M,K,c:Q[0]?.[0],o:open,d:day()}))}catch{}
  if(Q[0]&&!tried)tried=drafts()[Q[0][0]]||'';
  const c=Q[0],ids=stacks(),o=(v,n,s)=>`<option value="${v}"${v===s?' selected':''}>${n}</option>`;
  const nR=rv(ids).length,nL=S==='today'?rev(ids).length-nR:0,nN=sum(ids,need),nD=sum(ids,done);
  const chs=S==='today'?[]:DB.CHAPTERS[S];
  const chName=c&&DB.CHAPTERS[c[1]].find(x=>x[0]===c[2])[1];
  return top('Karteikarten','',`<div class="ctl" style="margin-top:14px"><label>Stapel<select id="cs"><button><selectedcontent></selectedcontent></button>${live().length?o('today','Alles für heute',S):''}${DB.STACKS.map(s=>o(s[0],s[1]+tick(CARD[s[0]]),S)).join('')}</select></label><label>Kapitel<select id="cd"${chs.length?'':' disabled'}><button><selectedcontent></selectedcontent></button>${o('*','Alle Kapitel',K)+chs.map(x=>o(x[0],x[1]+tick(CARD[S].filter(c=>c[2]===x[0])),K)).join('')}</select></label></div>`)+`<div class="body"><div class="in">
  <div class="tabs">${(S===AU?[['new','Offene Aufgaben',fresh_(AU).filter(inK).length+' offen'],['solved','Gelöste ansehen',CARD[AU].filter(x=>inK(x)&&!isNew(x)).length+' erledigt']]:[['due','Wiederholen',nR?'heute '+nR:'nichts fällig'],['new','Neue lernen',nN?'heute noch '+nN:nD?nD+' heute geschafft':'heute keine nötig'],['hard','Schwierige',ids.reduce((n,s)=>n+CARD[s].filter(x=>P(x)?.b===0).length,0)+' nicht gewusst'],['all','Alle, gemischt',sum(ids,s=>CARD[s].length)+' insgesamt']]).map(x=>`<button data-tab="${x[0]}" aria-pressed="${M===x[0]}"><b>${x[1]}</b><span>${x[2]}</span></button>`).join('')}</div>
  ${S===AU&&M==='solved'?solved():`<section class="sheet"><div class="field"><div><b>${c?chName:'Fertig'}</b><span>${c?stack(c[1])[1]+', '+esc(c[3]):ids.map(s=>stack(s)[1]).join(', ')}</span></div><span class="lf">${S===AU?`noch ${Q.length}<br>${M==='redo'?'Noch einmal':'Offene Aufgaben'}`:`noch ${Q.length}<br>${{due:'Wiederholen',new:'Neue Karten',hard:'Schwierige',all:'Alle'}[M]}`}</span></div><div class="card" id="card">${c?`<p class="q">${c[4]}</p>${c[5]}${c[8]?.k==='mc'?choices(c):c[8]?.k==='code'?tests(c)+editor(c):c[7]&&c[1]==='itP'?editor(c):''}${open&&c[8]?.k!=='mc'?`<div class="a">${c[8]?'<p class="lb2">Eine mögliche Lösung</p>':''}${c[6]}</div>`:''}`:endText(ids,nN,nL)}</div></section>
  <div class="act">${c&&c[8]?.k==='mc'?open?'<button id="next" class="main wide">Weiter</button>':'<button id="dk" class="wide">Weiß ich nicht</button>':c?open?isAu(c)?passed()?'<p class="sv">Gelöst. Deine Lösung ist unter „Gelöste ansehen“ gespeichert.</p><button id="yes" class="main wide">Weiter</button>':'<button id="later">Später selbst lösen</button><button id="yes" class="main">Erledigt, weiter</button>':'<button id="no">Nicht gewusst</button><button id="yes" class="main">Gewusst</button><button id="sure" class="wide">Kann ich sicher, nicht mehr zeigen</button>':`<button id="show" class="${c[8]?'':'main'}">${c[8]?'Lösung zeigen':'Antwort zeigen'}</button>`:M==='due'&&nN?`<button class="main wide" data-tab="new">Weiter mit ${nN===1?'1 neuer Karte':nN+' neuen Karten'}</button>`:M==='new'&&nR?`<button class="main wide" data-tab="due">Weiter mit ${nR===1?'1 Wiederholung':nR+' Wiederholungen'}</button>`:''}</div><button id="undo"${last?'':' disabled'}>Rückgängig</button>`}
  <h2>Alle Karten durchsuchen</h2><input id="find" type="search" style="width:100%" placeholder="Suchen, z. B. append oder Steiner" aria-label="Alle Karten durchsuchen" value="${esc(find)}"><div class="list" id="list">${hits()}</div></div></div>`}
function endText(ids,nN,nL){const t1=day(1),m=ids.reduce((n,s)=>n+CARD[s].filter(x=>!once(x)&&P(x)?.d===t1).length,0),mo=(nL&&M==='due'?`<p>Mehr als ${cap()} Wiederholungen am Tag musst du nicht machen. ${kn(nL)} ${nL===1?'hat':'haben'} noch Zeit.</p>`:'')+(m?`<p>Morgen ${m===1?'kommt':'kommen'} ${kn(m)} zur Wiederholung.</p>`:'');
  if(S===AU)return`<p class="q">${M==='redo'?'Fertig.':'Hier ist keine Aufgabe mehr offen.'}</p><p>Deine Lösungen findest du unter „Gelöste ansehen“.</p>`;
  return M==='due'?`<p class="q">${nN?'Keine Wiederholungen mehr für heute.':'Alles geschafft für heute.'}</p>${mo}`:M==='new'?`<p class="q">${S==='today'?'Keine neuen Karten mehr für heute.':'Hier gibt es keine neuen Karten mehr.'}</p>${S==='today'?'<p>Willst du mehr lernen, wähl oben einen einzelnen Stapel.</p>':''}${mo}`:`<p class="q">${M==='hard'?'Hier gibt es keine schwierigen Karten.':'Einmal durch.'}</p>`}
const plain=h=>h.replace(/<svg[\s\S]*?<\/svg>/g,' ').replace(/<[^>]+>/g,'');
function hits(){const f=find.trim().toLowerCase();if(f.length<2)return'';const r=DB.CARDS.filter(c=>plain(c[4]+' '+c[5]+' '+c[6]).toLowerCase().includes(f));
  return r.length?`<p style="margin:12px 0">${r.length} Treffer${r.length>60?', die ersten 60 stehen hier':''}</p>`+r.slice(0,60).map(c=>`<details><summary>${c[4]}</summary><p>${stack(c[1])[1]}, ${esc(c[3])}</p>${c[5]}${c[6]}</details>`).join(''):'<p style="margin:12px 0">Keine Karte gefunden.</p>'}
const passed=()=>!!res?.t?.length&&res.t.every(x=>x[0]);
function solved(){const l=CARD[AU].filter(x=>inK(x)&&!isNew(x));if(!l.length)return'<p>Hier hast du noch keine Aufgabe erledigt.</p>';
  return DB.CHAPTERS[AU].map(([k,n])=>{const a=l.filter(x=>x[2]===k);return a.length?`<h2>${n}</h2><div class="list">${a.map(sol).join('')}</div>`:''}).join('')}
function sol(c){const m=get('code',c[0]),mc=c[8]?.k==='mc',at=m?.d||P(c)?.f;
  return`<details><summary>${c[4]}${m&&!m.ok?` <small>${mc?'falsch beantwortet':'mit Lösung angeschaut'}</small>`:''}</summary>${at?`<p>Bearbeitet am ${nice(at)}</p>`:''}${c[5]}${mc?`<div class="ops">${c[8].o.map((o,i)=>`<div class="op${o[1]?' ok':m?.p===i?' bad':''}"><b>${'abcd'[i]}</b><div>${o[0]}<p class="ex2">${m?.p===i?'Deine Antwort. ':''}${o[2]}</p></div></div>`).join('')}</div>`
    :`${tests(c)}<p class="lb2">Deine Lösung</p>${m?.v?`<pre>${esc(m.v)}</pre>`:'<p>Zu dieser Aufgabe ist kein eigener Code gespeichert.</p>'}<details><summary>Eine mögliche Lösung</summary>${c[6]}</details><button data-redo="${c[0]}">Noch einmal lösen</button>`}</details>`}
function saveAu(c,v,ok){if(ok||!get('code',c[0])?.ok)put('code',c[0],{...v,ok:ok?1:0,d:day()})}
function rate(y){const c=Q[0];if(!c||!open)return;const o=P(c),t=day();last={c,o,Q:[...Q]};
  if(isAu(c)){const mc=c[8]?.k==='mc';if(mc)saveAu(c,{p:pick},y);else if(y&&!passed()&&tried.trim()&&tried.trim()!==(c[8]?.s||'').trim())saveAu(c,{v:tried},0);
    if(y||mc)draft(c[0],'');Q.shift();open=false;tried='';res=null;ord=null;pick=null;hn=0;put(ck(AU),c[0],{b:y||mc||o?.b>0?1:0,d:t,f:o?.f||t,r:t});return draw(1)}
  const early=o&&o.d>t&&y===true,b=!y?0:y===2?4:Math.min((o?.b??0)+(early?0:1),4);
  const ex=toD(exOf(c[1]));ex.setDate(ex.getDate()+1);
  draft(c[0],'');Q.shift();if(!y)Q.splice(Math.min(4,Q.length),0,c);open=false;tried='';res=null;ord=null;pick=null;hn=0;
  put(ck(c[1]),c[0],{b,d:!y?day(1):y===2?ymd(ex):early?o.d:day(GAP[b-1]),f:o?.f||t,r:t});draw(1)}
function undo(){if(!last)return;const{c,o}=last;Q=last.Q;last=null;open=false;tried='';res=null;ord=null;pick=null;hn=0;put(ck(c[1]),c[0],o?{b:o.b,d:o.d,f:o.f,...(o.r?{r:o.r}:{})}:{x:1});draw(1)}

/* Python-Editor: Farben: Befehle lila, Parameter orange, Ausführen im Hintergrund */
const KW=/^(False|None|True|and|as|assert|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|not|or|pass|raise|return|try|while|with|yield)$/;
const BI=/^(abs|all|any|bool|dict|enumerate|float|input|int|isinstance|len|list|max|min|open|print|range|reversed|round|set|sorted|str|sum|tuple|type|zip|[A-Z]\w*Error|Exception)$/;
/* Je Zeile die Parameter der Funktion, in der sie steht */
function params(t){let cur=null;return t.split('\n').map(l=>{const d=l.match(/^(\s*)def\s+[\p{L}\p{N}_]+\s*\(([^)]*)/u),i=l.match(/^\s*/)[0].length;
  if(d)cur={i:d[1].length,p:new Set(d[2].split(',').map(x=>x.trim().replace(/^\*+/,'').split(/[=:\s]/)[0]).filter(Boolean))};else if(cur&&l.trim()&&i<=cur.i)cur=null;return cur?.p})}
function color(t){let def=false,line=0;const pa=params(t);return t.replace(/(#[^\n]*)|("{3}[\s\S]*?(?:"{3}|$)|'{3}[\s\S]*?(?:'{3}|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\d+(?:\.\d+)?)|([\p{L}_][\p{L}\p{N}_]*)|([\s\S])/gu,(m,c,q,n,w,z)=>{
  if(z==='\n')line++;else if(q)line+=q.split('\n').length-1;
  if(c)return`<i class="c">${esc(c)}</i>`;if(q)return`<i class="q2">${esc(q)}</i>`;if(n)return`<i class="n">${n}</i>`;
  if(w){if(def){def=false;return`<i class="d">${w}</i>`}if(w==='def'||w==='class')def=true;return KW.test(w)?`<i class="k">${w}</i>`:pa[line]?.has(w)?`<i class="p">${w}</i>`:BI.test(w)?`<i class="b">${w}</i>`:w}return esc(m)})}
/* Entwürfe je Karte, nur auf diesem Gerät */
const drafts=()=>{try{return JSON.parse(localStorage.getItem('lern-code'))||{}}catch{return{}}};
function draft(id,t){const d=drafts();if(t)d[id]=t;else delete d[id];try{localStorage.setItem('lern-code',JSON.stringify(d))}catch{}}
let res=null,W=null,wReady=false,running=false,limit;
/* Aufgaben: c[8] = {k:'code',s:Gerüst,t:[[vorher,Test,Ergebnis]],h:[Tipps]} oder {k:'mc',o:[[Text,richtig,Erklärung]]} */
const tests=c=>`<div class="tw"><table class="dt tst"><tr><th>Test</th><th>Ergebnis</th></tr>${c[8].t.map(t=>`<tr><td><pre>${esc((t[0]?t[0]+'\n':'')+t[1])}</pre></td><td><pre class="out">${esc(t[2])}</pre></td></tr>`).join('')}</table></div>`;
function choices(c){ord??=shuf(c[8].o.map((_,i)=>i));return `<div class="ops">${ord.map((i,n)=>{const o=c[8].o[i],m=pick===null?'':o[1]?' ok':pick===i?' bad':'';
  return `<button class="op${m}" data-op="${i}"${pick===null?'':' disabled'}><b>${'abcd'[n]}</b><div>${o[0]}${pick===null?'':`<p class="ex2">${o[1]?'Richtig. ':pick===i?'Falsch. ':''}${o[2]}</p>`}</div></button>`}).join('')}</div>`}
const tips=c=>c[8]?.h?.length?`<div class="tips">${c[8].h.slice(0,hn).map((h,i)=>`<p><b>Tipp ${i+1}:</b> ${h}</p>`).join('')}${hn<c[8].h.length?`<button id="tip" class="link">${hn?'Noch ein Tipp':'Tipp zeigen'} (${hn} von ${c[8].h.length})</button>`:''}</div>`:'';
const editor=c=>`<div class="ed"><pre class="ln" id="ln" aria-hidden="true"></pre><div class="ew"><pre id="hl" aria-hidden="true"></pre><textarea id="try" aria-label="Dein Python-Code" wrap="off" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" placeholder="Schreib deinen Code hier">${esc(tried||c[8]?.s||'')}</textarea></div></div>
  <div class="run">${c[8]?'<button id="chk" class="main">Prüfen</button><button id="run">Ausführen</button>':'<button id="run" class="main">Ausführen</button>'}<button id="in">Einrücken</button><button id="ou">Ausrücken</button>${c[8]?'<button id="rst">Zurücksetzen</button>':''}</div><div id="res" role="status">${resHtml()}</div>${tips(c)}`;
function paint(){const e=$('try');if(!e)return;const n=Math.max(8,e.value.split('\n').length);$('hl').innerHTML=color(e.value)+'\n';$('ln').textContent=Array.from({length:n},(_,i)=>i+1).join('\n');e.style.height=n*24+24+'px';$('hl').style.transform=`translateX(${-e.scrollLeft}px)`}
const HELP={SyntaxError:'Python versteht die Zeile nicht. Oft fehlt ein Doppelpunkt, eine Klammer oder ein Anführungszeichen, manchmal in der Zeile davor.',IndentationError:'Die Einrückung stimmt nicht. Nach einem Doppelpunkt musst du einrücken, gleiche Blöcke stehen gleich weit rechts.',TabError:'Tabs und Leerzeichen sind gemischt.',NameError:'Diesen Namen kennt Python nicht. Vertippt, noch nicht angelegt oder Anführungszeichen vergessen?',TypeError:'Der Typ passt nicht, oder die Anzahl der Werte beim Aufruf stimmt nicht.',ValueError:'Der Wert lässt sich so nicht verwenden, z. B. int("abc").',IndexError:'Diesen Index gibt es nicht. Gezählt wird ab 0.',KeyError:'Diesen Key gibt es im Dictionary nicht.',AttributeError:'Diese Methode hat der Wert nicht.',ZeroDivisionError:'Du teilst durch 0.',RecursionError:'Die Funktion ruft sich endlos selbst auf.',UnboundLocalError:'Die Variable wird in der Funktion benutzt, bevor sie dort einen Wert hat.'};
const errHtml=e=>`<div class="err"><b>${e[2]?'Zeile '+e[2]+': ':''}${esc(e[0])}</b><p>${esc(e[1])}</p>${HELP[e[0]]?`<p>${HELP[e[0]]}</p>`:''}</div>`;
function resHtml(){if(!res)return'';const{o,m,e,t}=res;
  if(t){const n=t.filter(x=>x[0]).length,T=Q[0]?.[8]?.t||[];
    return `<p class="sum ${n===t.length?'good':'bad'}">${n===t.length?'Alle '+n+' Tests bestanden':n+' von '+t.length+' Tests bestanden'}</p>${t.map((x,i)=>x[0]?`<p class="ts good">Test ${i+1}: bestanden</p>`:`<div class="ts bad"><p>Test ${i+1}: noch falsch</p><pre>${esc((T[i][0]?T[i][0]+'\n':'')+T[i][1])}</pre>${x[2]?errHtml(x[2]):`<div class="two2"><div><p class="lb2">Erwartet</p><pre class="out">${esc(T[i][2])}</pre></div><div><p class="lb2">Dein Ergebnis</p><pre class="out">${esc(x[1]||'(keine Ausgabe)')}</pre></div></div>${/^None$/m.test(x[1])&&!/^None$/m.test(T[i][2])?'<p>None heißt oft: Es fehlt ein return.</p>':''}`}</div>`).join('')}${res.own?'<p class="msg">Dein Code hat ein eigenes print. In Moodle würde das mitgezählt, lösch es vor dem Abgeben.</p>':''}`}
  return(o?`<p class="lb2">Ausgabe</p><pre class="out">${esc(o)}</pre>`:'')+(e?errHtml(e):'')+(m?`<p class="msg">${m}</p>`:'')}
function show(){const el=$('res');if(el)el.innerHTML=resHtml();const b=$('run');if(b){b.textContent=running?'Stopp':'Ausführen'}const k=$('chk');if(k)k.disabled=running;tint()}
function halt(m){clearTimeout(limit);W?.terminate();W=null;wReady=false;running=false;res={...res,m};show()}
function run(chk){if(running)return halt('Angehalten.');const code=$('try').value;if(!code.trim()){res={m:'Schreib zuerst etwas in das Feld.'};return show()}
  const id=Q[0][0],T=chk===true?Q[0][8].t:null;running=true;res={o:'',m:wReady?'':'Python wird geladen. Beim ersten Mal dauert das etwas.'};show();
  if(!W){W=new Worker('py/worker.js');W.onerror=()=>halt('Python konnte nicht geladen werden. Prüfe dein Internet und versuch es noch einmal.')}
  W.onmessage=({data:d})=>{if(d.ready)wReady=true;else if(d.fail)halt('Python konnte nicht geladen werden. Prüfe dein Internet und versuch es noch einmal.');
    else if(d.start){res.m='';show();limit=setTimeout(()=>halt('Nach 5 Sekunden gestoppt. Wahrscheinlich eine Endlosschleife: Ändert sich in deiner while-Schleife etwas?'),5000)}
    else if(d.out){if(res.o.length<20000){res.o+=d.out;if(!show.q){show.q=1;setTimeout(()=>{show.q=0;show()},60)}}}
    else if(d.done){clearTimeout(limit);running=false;if(d.tests){res={t:d.tests,own:d.own};if(d.tests.every(x=>x[0])&&Q?.[0]?.[0]===id&&isAu(Q[0])){const c=Q[0],o=P(c);tried=code;saveAu(c,{v:code},1);put(ck(AU),id,{b:1,d:day(),f:o?.f||day(),r:day()})}
      if(d.tests.every(x=>x[0])&&page==='karten'&&Q?.[0]?.[0]===id){open=true;const y=scrollY;draw();scrollTo(0,y);return}return show()}res.e=d.err;if(!res.o&&!d.err)res.m='Läuft ohne Fehler, gibt aber nichts aus. Ruf deine Funktion mit print(...) auf.';show()}};
  W.postMessage({code,tests:T})}
function ins(t){const e=$('try');e.focus();if(!document.execCommand('insertText',false,t)){e.setRangeText(t,e.selectionStart,e.selectionEnd,'end');e.dispatchEvent(new Event('input',{bubbles:true}))}}
function shift(back){const e=$('try'),v=e.value,a=v.lastIndexOf('\n',e.selectionStart-1)+1,s=e.selectionStart,z=e.selectionEnd;let b=v.indexOf('\n',z>s&&v[z-1]==='\n'?z-1:z);if(b<0)b=v.length;
  const L0=v.slice(a,b).split('\n'),N=L0.map(l=>back?l.replace(/^ {1,4}/,''):'    '+l),t=N.join('\n');e.focus();e.setSelectionRange(a,b);
  if(t!==v.slice(a,b)){if(t)ins(t);else{e.setRangeText('',a,b,'end');e.dispatchEvent(new Event('input',{bubbles:true}))}}const d0=N[0].length-L0[0].length;e.setSelectionRange(Math.max(a,s+d0),Math.max(a,z+t.length-(b-a)))}
const tint=()=>view.querySelectorAll('.card pre:not(.out):not(#hl):not(#ln):not([data-c]),.list pre:not(.out)').forEach(p=>{if(!p.dataset.c){p.dataset.c=1;p.innerHTML=color(p.textContent)}});

/* Fächer und Unterlagen */
const isF=(id,k)=>{const f=get('files',id);return f&&f.k===k};
let ask='';const open_={};
const fRow=(id,n,own)=>`<li>${open_[id]?`<a href="${open_[id]}" target="_blank" rel="noopener">${esc(n)} öffnen</a>`:`<button class="link" data-o="${esc(id)}">${esc(n)}</button>`}${own?`<button class="link" data-x="${esc(id)}">${ask===id?'Wirklich löschen?':'Löschen'}</button>`:''}</li>`;
function drawFiles(){for(const k in NAME){const el=$('f-'+k);if(!el)continue;
  el.innerHTML=DB.FILES.filter(f=>f[0]===k).map(f=>fRow(f[2],f[1])).join('')+Object.keys(L.files||{}).filter(id=>isF(id,k)).map(id=>fRow(id,get('files',id).n,1)).join('')||'<li>Noch keine Dateien.</li>'}}
async function openFile(id,b,pg){const t=b.textContent,w=window.open('','_blank');b.disabled=true;b.textContent='Lädt …';
  try{const u=await(await raw('unterlagen/'+id)).arrayBuffer();open_[id]=URL.createObjectURL(new Blob([u],{type:/\.pdf$/i.test(id)?'application/pdf':/\.png$/i.test(id)?'image/png':/\.jpe?g$/i.test(id)?'image/jpeg':'application/octet-stream'}));if(w)w.location=open_[id]+(pg?'#page='+pg:'');if(page==='lernen')redraw();else drawFiles()}
  catch{w?.close();b.disabled=false;b.textContent=t+' (konnte nicht geladen werden, noch einmal tippen)'}}
function faecher(){return top('Fächer','Prüfungsinfos, Karten, Unterlagen und deine Notizen')+`<div class="body"><div class="in">${EXAM.map(e=>{const k=e[3],b=DB.PLAN.filter(p=>p[3]===k&&p[2]),n=b.filter(p=>!isDone(p[0]));
  return `<section class="subj"><div><h3>${NAME[k]}</h3><p><b>Prüfung ${nice(e[1],1)}</b></p><ul>${DB.INFO[k].map(x=>`<li>${x}</li>`).join('')}</ul><p>${n.length?`Noch ${n.length} ${n.length===1?'Block':'Blöcke'}, ${n.reduce((s,p)=>s+p[2],0)} Stunden`:'Alle Blöcke erledigt'}</p></div>
  <div><ul>${DB.STACKS.filter(s=>s[2]===k).map(s=>`<li><a href="#karten" data-s="${s[0]}">Karten ${s[1]}</a><span>${CARD[s[0]].length}</span></li>`).join('')}${(DB.LINKS[k]||[]).map(l=>`<li><a href="${l[1]}" target="_blank" rel="noopener">${l[0]}</a></li>`).join('')}</ul>
  <b>Unterlagen</b><ul id="f-${k}"></ul><label class="up">Dateien hochladen<input type="file" multiple data-u="${k}"></label><p id="u-${k}" role="status"></p>
  <label for="n-${k}" style="display:block;margin:16px 0 4px;font-weight:600">Notizen und Fehlerliste</label><textarea id="n-${k}" data-n="${k}">${esc(get('notes',k)?.v||'')}</textarea></div></section>`}).join('')}</div></div>`}
async function upload(k,list){const m=$('u-'+k);let n=0;
  for(const f of list){m.textContent=`${++n} von ${list.length} wird hochgeladen …`;
    if(f.size>25e6){m.textContent=`„${f.name}“ ist größer als 25 MB und wurde nicht hochgeladen.`;break}
    const id=Date.now().toString(36)+'-'+f.name.normalize('NFKD').replace(/[^\w.\-]+/g,'_').slice(-80);
    try{await write('unterlagen/'+id,new Uint8Array(await f.arrayBuffer()),null,'Datei');put('files',id,{n:f.name,k});drawFiles()}
    catch{m.textContent=`„${f.name}“ konnte nicht hochgeladen werden. Versuch es noch einmal.`;break}
    if(n===list.length)m.textContent=n===1?'Datei hochgeladen.':n+' Dateien hochgeladen.'}}

/* Stand */
function stand(){const all=DB.CARDS.filter(sit).length,b=DB.PLAN.filter(p=>p[2]),hd=b.filter(p=>isDone(p[0])).reduce((s,p)=>s+p[2],0),h=b.reduce((s,p)=>s+p[2],0);
  const bar=(n,x,y,u)=>`<div class="bar"><span>${n}</span><i><b style="width:${y?x/y*100:0}%"></b></i><span>${x} / ${y} ${u}</span></div>`;
  return top('Dein Stand',`${hd} von ${h} Stunden gelernt, ${all} von ${DB.CARDS.length} Karten sitzen`)+`<div class="body"><div class="in"><h2 style="margin-top:0">Lernstunden</h2>${EXAM.map(e=>{const p=b.filter(x=>x[3]===e[3]);return bar(NAME[e[3]],p.filter(x=>isDone(x[0])).reduce((s,x)=>s+x[2],0),p.reduce((s,x)=>s+x[2],0),'h')}).join('')}
  <h2>Gestoppte Zeit</h2><div class="list">${Object.keys(NAME).map(k=>`<div class="tz"><span>${NAME[k]}</span><span>${clock(total('',k))}</span></div>`).join('')}<div class="tz"><b>Insgesamt</b><b>${clock(total())}</b></div></div>
  <h2>Karten, die sitzen</h2><p>Eine Karte sitzt, wenn du sie an zwei verschiedenen Tagen gewusst hast. Bei IT-Aufgaben und Karten zum Code-Schreiben reicht einmal.</p>${DB.STACKS.map(s=>bar(s[1],CARD[s[0]].filter(sit).length,CARD[s[0]].length,'')).join('')}
  <h2>Kapitel</h2><div class="list">${DB.STACKS.map(s=>`<details><summary>${s[1]}</summary>${DB.CHAPTERS[s[0]].map(([k,n])=>{const c=CARD[s[0]].filter(x=>x[2]===k);return bar(n,c.filter(sit).length,c.length,'')}).join('')}</details>`).join('')}</div></div></div>`}

/* Anzeige */
const V={heute,lernen,plan,karten,faecher,stand};let page='heute',drawn=day();
function draw(stay){view.innerHTML=V[page]();$('talk').hidden=!/^(heute|lernen|plan)$/.test(page);document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  if(page==='faecher'){drawFiles()}
  tint();paint();if(running)show();tBar();
  if(stay){const s=document.querySelector('.sheet');if(s&&s.getBoundingClientRect().top<0)s.scrollIntoView({block:'start'})}}
function route(){const p=location.hash.slice(1);page=V[p]?p:'heute';vd='';draw();scrollTo(0,0)}
view.addEventListener('toggle',e=>{const k=e.target.dataset?.w8;if(k)wo[k]=e.target.open},true);
$('tbar').addEventListener('click',e=>{const b=e.target.closest('button');if(b)tClick(b)});
view.addEventListener('click',async e=>{const b=e.target.closest('button,a');if(!b)return;if(page==='lernen'&&lClick(b))return;if(tClick(b))return;
  if(b.dataset.today!==undefined){S='today';M=b.dataset.today;K='*';Q=null}
  else if(b.dataset.s){S=b.dataset.s;M=b.dataset.m||'';K=b.dataset.k||'*';Q=null}
  else if(b.dataset.tab){M=b.dataset.tab;Q=null;draw(1)}
  else if(b.id==='show'){tried=$('try')?.value||'';open=true;draw(1);$('yes').focus({preventScroll:true})}
  else if(b.dataset.op!==undefined){if(pick===null){pick=+b.dataset.op;open=true;const y=scrollY;draw();scrollTo(0,y);$('next')?.focus({preventScroll:true})}}
  else if(b.id==='dk'){pick=-1;open=true;draw()}
  else if(b.id==='next')rate(!!Q[0][8].o[pick]?.[1]);
  else if(b.id==='chk')run(true);
  else if(b.id==='tip'){hn++;tried=$('try')?.value||'';const y=scrollY;draw();scrollTo(0,y)}
  else if(b.id==='rst'){if(running)halt('');tried='';res=null;draft(Q[0][0],'');draw()}
  else if(b.id==='run')run();else if(b.id==='in')shift();else if(b.id==='ou')shift(1);
  else if(b.id==='later')rate(false);else if(b.dataset.redo){Q=[DB.CARDS.find(c=>c[0]===b.dataset.redo)];M='redo';last=null;open=false;tried='';res=null;ord=null;pick=null;hn=0;draw();scrollTo(0,0)}
  else if(b.id==='sure')rate(2);
  else if(b.id==='yes')rate(true);else if(b.id==='no')rate(false);else if(b.id==='undo')undo();
  else if(b.dataset.d||b.dataset.w!==undefined){const w=+b.dataset.w,y=scrollY;sel=b.dataset.d||(w?plus(sel,w):day());draw();scrollTo(0,y);const f=b.dataset.d?`[data-d="${sel}"]`:`[data-w="${w}"]`;view.querySelector(f)?.focus({preventScroll:true});
    if(b.dataset.d){const g=$('tag');if(g.getBoundingClientRect().top>innerHeight-160)g.scrollIntoView({block:'center'})}}
  else if(b.dataset.bk){put('plan',b.dataset.bk,{...get('plan',b.dataset.bk),o:0});redraw()}else if(b.dataset.md){put('msg',b.dataset.md,{x:1});redraw()}
  else if(b.id==='old'){old=!old;draw()}
  else if(b.dataset.o)openFile(b.dataset.o,b,b.dataset.pg);
  else if(b.dataset.x){const id=b.dataset.x;if(ask!==id){ask=id;drawFiles();return}ask='';
    try{const j=await(await api('unterlagen/'+id,{accept:'application/vnd.github.object+json'})).json();await api('unterlagen/'+id,{method:'DELETE',body:JSON.stringify({message:'Datei gelöscht',sha:j.sha})});put('files',id,{x:1})}catch{}drawFiles()}});
view.addEventListener('change',e=>{const t=e.target,d=t.dataset;
  if(d.l)return tickStep(d.l,t.checked);if(t.id==='lt0'){if(t.value)saveDay(x=>{x.s=t.value;delete x.a});return}
  if(d.p){put('plan',d.p,{...get('plan',d.p),v:t.checked?1:0});const y=scrollY;draw();scrollTo(0,y)}
  else if(d.m){if(t.value){put('plan',d.m,{...get('plan',d.m),d:t.value});const y=scrollY;draw();scrollTo(0,y)}}
  else if(d.u){upload(d.u,[...t.files]);t.value=''}
  else if(t.id==='tf'){fach=t.value;const x=runT();if(x){put('time','run',{s:x.s,a:x.a,f:fach})}}
  else if(t.id==='pf'){filt=t.value;draw()}
  else if(t.id==='cs'){S=t.value;K='*';M='';Q=null;draw()}else if(t.id==='cd'){K=t.value;Q=null;draw()}});
view.addEventListener('input',e=>{const t=e.target;if(t.id==='try'){if(/[„“”‚‘’]/.test(t.value)){const a=t.selectionStart;t.value=t.value.replace(/[„“”]/g,'"').replace(/[‚‘’]/g,"'");t.setSelectionRange(a,a)}tried=t.value;if(Q?.[0])draft(Q[0][0],tried);paint()}
  else if(t.id==='find'){find=t.value;$('list').innerHTML=hits();tint()}else if(t.dataset.n)put('notes',t.dataset.n,{v:t.value})});
view.addEventListener('keydown',e=>{const t=e.target;if(t.id!=='try')return;
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(!running)run()}
  else if(e.key==='Tab'){e.preventDefault();if(e.shiftKey)shift(1);else if(t.selectionStart!==t.selectionEnd)shift();else ins('    ')}
  else if(e.key==='Escape')t.blur();
  else if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const l=t.value.slice(t.value.lastIndexOf('\n',t.selectionStart-1)+1,t.selectionStart);
    const w=l.match(/^ */)[0],x=/:\s*(#.*)?$/.test(l)?w+'    ':/^\s*(return|break|pass|continue)\b/.test(l)?w.slice(4):w;ins('\n'+x)}
  else if(e.key==='Backspace'&&t.selectionStart===t.selectionEnd){const a=t.selectionStart,l=t.value.slice(t.value.lastIndexOf('\n',a-1)+1,a);if(l&&/^ +$/.test(l)&&l.length%4===0){e.preventDefault();t.setSelectionRange(a-4,a);if(!document.execCommand('delete')){t.setRangeText('',a-4,a,'end');t.dispatchEvent(new Event('input',{bubbles:true}))}}}});
view.addEventListener('scroll',e=>{if(e.target.id==='try')$('hl').style.transform=`translateX(${-e.target.scrollLeft}px)`},true);
addEventListener('hashchange',()=>DB&&route());
document.addEventListener('visibilitychange',()=>{if(!DB)return;if(document.hidden){if(dirty.size)sync();return}if(drawn!==day()){drawn=day();sel=drawn;Q=null;last=null;draw()}sync(true);fresh()});
addEventListener('online',()=>DB&&sync(true));

/* Sag-Leiste: versteht einfache Sätze ohne KI. Was sie nicht versteht, wird in msg gespeichert und beim nächsten Chat gelesen */
const WD=['sonntag','montag','dienstag','mittwoch','donnerstag','freitag','samstag'],MO=['januar','februar','maerz','april','mai','juni','juli','august','september','oktober','november','dezember'];
const FA={TZ:/\btz\b|\bt ?z\b|zeichnen/,Chemie:/chemie|werkstoff/,IT:/\bit\b|python|informatik|programmier/,TM:/\btm\b|mechanik/,BWL:/\bbwl\b|betriebswirt/,Mathe:/mathe/};
const nrm=s=>s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
const hrs=d=>DB.PLAN.filter(p=>p[2]&&when(p)===d).reduce((n,p)=>n+p[2],0),hT=n=>n===1?'1 Stunde':n+' Stunden';
const LIM={'2027-01-02':1,'2027-01-03':4},lim=d=>LIM[d]??(d<'2027-01-07'?10:{0:6,6:6,1:2,2:2}[toD(d).getDay()]??4);
const exD=f=>EXAM.find(p=>p[3]===f)[1];
let tkU=null,tkB=[],tkBusy=false;
function answer(t,b=[]){tkB=b;$('tka').innerHTML=`<p>${esc(t)}</p>${b.length?`<div class="run">${b.map((x,i)=>`<button type="button" data-tk="${i}">${esc(x[0])}</button>`).join('')}</div>`:''}`}
const okay=t=>{redraw();answer(t,[['Rückgängig',undoT]])};
function undoT(){if(!tkU)return answer('Es gibt nichts zum Rückgängigmachen.');for(const[k,id,v]of tkU)put(k,id,v?{...v,t:undefined}:{x:1});tkU=null;autoC={};redraw();answer('Rückgängig gemacht.')}
const remember=a=>tkU=a.map(([k,id])=>[k,id,get(k,id)]);
const label=p=>`${p[3]} „${p[4]}“`,names=b=>b.length===1?label(b[0]):b.length+' Blöcke';
const nextFree=(p,from)=>{for(let d=from;d<exD(p[3]);d=plus(d,1))if(hrs(d)+p[2]<=lim(d))return d;return''};
function doMove(b,to){
  if(to<day())return answer('Der Tag ist schon vorbei. Sag mir ein Datum ab heute.');
  const x=b.find(p=>to>exD(p[3]));if(x)return answer(`Das geht nicht: Die Prüfung in ${NAME[x[3]]} ist schon am ${nice(exD(x[3]))}`,nextFree(x,plus(day(),1))?[[`Auf ${nice(nextFree(x,plus(day(),1)))} legen`,()=>doMove(b,nextFree(x,plus(day(),1)))]]:[]);
  b=b.filter(p=>when(p)!==to);if(!b.length)return answer(`Das steht schon am ${nice(to,1)}.`);
  const own=get('days',to);remember([...b.map(p=>['plan',p[0]]),...(own?[['days',to]]:[])]);
  if(own?.k)put('days',to,{...own,k:own.k.filter(i=>!b.some(p=>p[0]===i))});
  for(const p of b)put('plan',p[0],{...get('plan',p[0]),d:to});
  const h=hrs(to);okay(`${names(b)} ${b.length===1?'ist':'sind'} jetzt am ${nice(to,1)}. An dem Tag sind es damit ${hT(h)}${h>lim(to)?', das ist ganz schön viel':''}.`)}
function doDel(b){remember(b.map(p=>['plan',p[0]]));for(const p of b)put('plan',p[0],{...get('plan',p[0]),o:1});okay(`${names(b)} gestrichen. Unter „Plan“ ganz unten kannst du ${b.length===1?'den Block':'sie'} später zurückholen.`)}
function doDone(b){remember(b.map(p=>['plan',p[0]]));for(const p of b)put('plan',p[0],{...get('plan',p[0]),v:1});okay(`${names(b)} abgehakt. Stark!`)}
function delStep(d,o){remember([['days',d]]);saveDay(x=>{const k=x.items.findIndex(y=>y.i===o.i);x.items.splice(k,1)},d);okay(`„${o.t}“ ist aus dem Ablauf ${d===day()?'von heute':'am '+nice(d)} raus.`)}
function pickB(b,verb,fn,a){if(b.length===1||a)return fn(b);answer(`Was genau soll ich ${verb}?`,[...b.slice(0,6).map(p=>[`${p[3]}: ${p[4]} (${nice(when(p))})`,()=>fn([p])]),...(b.length<7?[['Alle '+b.length,()=>fn(b)]]:[])])}
function askDay(b){const p=b[0],a=plus(day(),1),f=nextFree(p,a),c=[...new Set([a,plus(day(),2),f].filter(d=>d&&d<=exD(p[3])&&d!==when(p)))];
  answer(`Auf welchen Tag soll ${names(b)}?`,c.map(d=>[`${nice(d)}${d===f?' (da ist Platz)':''}`,()=>doMove(b,d)]))}
/* Datumsangaben finden: [{d, vor: Text davor}] und den Satz ohne sie zurückgeben */
function dates(s){const out=[],y=+day().slice(0,4),mk=(t,m)=>{const T=toD(day());for(const Y of[y,y+1]){const d=new Date(Y,m,t);if(d.getMonth()===m&&d>=new Date(T-864e5*40)&&(Y>y||d>=T||T-d<864e5*3))return ymd(d)}return null};
  const re=new RegExp(`\\b(uebermorgen|heute|morgen)\\b|\\b(?:naechste[nrs]? |kommende[nrs]? |diese[nrs]? )?(${WD.join('|')}|sonnabend)\\b|\\b(\\d{1,2})\\. ?(?:(\\d{1,2})\\.?(?:20\\d\\d|\\d\\d)?(?!\\d)|(${MO.join('|')}))|\\b(\\d{1,2})\\.(?= |$)`,'g');
  const rest=s.replace(re,(m,a,w,t,mo,mn,only,off)=>{let d=null;if(a)d=day({heute:0,morgen:1,uebermorgen:2}[a]);else if(w){const k=w==='sonnabend'?6:WD.indexOf(w),n=(k-toD(day()).getDay()+7)%7;d=day(n||7)}
    else if(t)d=mk(+t,mo?mo-1:MO.indexOf(mn));else{let D=toD(day());for(let i=0;i<40&&!d;i++){if(D.getDate()===+only)d=ymd(D);D.setDate(D.getDate()+1)}}
    if(!d)return m;out.push({d,v:s.slice(0,off)});return' '});return[out,rest]}
function swap(s){const h=s.replace(/.*?tausche?n?\b/,'').split(/ mit | gegen | und /);if(h.length!==2)return false;
  const f=h.map(x=>{const[d,r]=dates(x),F=Object.keys(FA).find(f=>FA[f].test(r)),c=DB.PLAN.filter(p=>p[2]&&!isDone(p[0])&&p[3]===F&&when(p)>=day()&&(!d[0]||when(p)===d[0].d));const m=c.map(when).sort()[0];return c.filter(p=>when(p)===m)});
  if(!f.every(c=>c.length===1)||when(f[0][0])===when(f[1][0]))return false;const[a,b]=[f[0][0],f[1][0]],A=when(a),B=when(b);if(B>exD(a[3])||A>exD(b[3]))return false;
  remember([['plan',a[0]],['plan',b[0]]]);put('plan',a[0],{...get('plan',a[0]),d:B});put('plan',b[0],{...get('plan',b[0]),d:A});okay(`Getauscht: ${label(a)} ist jetzt am ${nice(B,1)}, ${label(b)} am ${nice(A,1)}.`);return true}
/* Zwei Wünsche in einem Satz: den ersten machen, der zweite bleibt im Feld stehen */
function talk(t){const p=t.split(/\s+(?:und|dann)\s+(?:dann\s+)?/i),V_=/schieb|leg|lösch|loesch|streich|entfern|weg\b|raus\b|tausch|fang|start|pause|fertig|erledigt|\bauf (?:über)?morgen/i;
  if(p.length===2&&!/tausch/i.test(p[0])&&p.every(x=>V_.test(x))){talk1(p[0]);$('tki').value=p[1];$('tka').insertAdjacentHTML('beforeend','<p>Der zweite Wunsch steht noch im Feld. Drück einfach „Los“.</p>')}else talk1(t)}
function talk1(raw_){const s0=nrm(raw_).replace(/[!,;„“"]/g,' ').replace(/\s+/g,' ').trim();if(!s0)return;
  if(/rueckgaengig|zurueckhol|mach das zurueck/.test(s0)&&tkU)return undoT();
  if(/tausch/.test(s0)&&swap(s0))return;
  let tm=null,s=/tausch/.test(s0)?'':s0.replace(/\bhalb (\d{1,2})\b/,(m,h)=>{tm=[(+h<8?+h+12:+h)-1,30];return' '});
  if(!tm)s=s.replace(/\b(\d{1,2})(?:[:.](\d{2}))? ?uhr(?: (\d{2})\b)?|\b(\d{1,2}):(\d{2})\b/,(m,h,mi,m2,h2,mi2)=>{tm=[+(h??h2),+(mi??m2??mi2??0)];return' '});
  if(tm&&(tm[0]>23||tm[1]>59))tm=null;
  const[ds,rest]=dates(s),base=page==='lernen'?vd||day():page==='heute'?sel:day();s=rest;
  const from=x=>/\b(von|vom|ab|aus)( dem)? ?$/.test(x.v),to_=x=>/\b(auf|nach|zu|zum|fuer)( den| dem)? ?$/.test(x.v);
  let src=ds.find(from)||null,tgt=ds.find(to_)||null;
  if(ds.length>1){src??=ds.find(x=>x!==tgt);tgt??=ds.filter(x=>x!==src).at(-1)}
  const D1=ds.length===1?ds[0]:null,all=/\balles\b|\balle\b|ganzen? tag|komplett/.test(s);
  const F=Object.keys(FA).find(f=>FA[f].test(s));
  const words=s.split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/^(bitte|verschieb|loesch|streich|entfern|kannst|moechte|will|soll|noch|heute|morgen|mach|den|block|bloecke|eine[nmr]?|lieber|doch|rausl?|nimm|lass|weg|stunden?|aufgaben?|lernen|python|mathe|chemie|abend|frueh|machen|nicht|keine?n?|schaff)/.test(w));
  const score=t=>{const k=nrm(t).split(/[^a-z0-9]+/);return words.filter(w=>k.some(x=>x.length>3&&(x.startsWith(w.slice(0,6))||w.startsWith(x)))).length};
  const open_B=DB.PLAN.filter(p=>p[2]&&!isDone(p[0]));
  const find=at=>{let c=open_B.filter(p=>!F||p[3]===F);if(at)c=c.filter(p=>when(p)===at);
    if(all)return at||F&&!DB.PLAN.some(p=>when(p)===base)?c:c.filter(p=>when(p)===base);
    const m=Math.max(0,...c.map(p=>score(p[4])));if(m){c=c.filter(p=>score(p[4])===m);const n=c.filter(p=>when(p)===base);return n.length&&!at?n:c}
    if(!F)return[];if(at)return c;const n=c.filter(p=>when(p)===base);if(n.length)return n;const d=c.map(when).filter(d=>d>=day()).sort()[0];return c.filter(p=>when(p)===d)};
  const steps=at=>dayPlan(at).items.filter(o=>!chk(at,o.i)),none=()=>answer(`Dazu finde ich ${F?'in '+NAME[F]+' ':''}keinen offenen Block. Schreib am besten Fach und Tag dazu, zum Beispiel: „TZ von heute auf morgen“.`);
  const del=/loesch|entferne?n?\b|streich|\braus\b|rausnehm|\bweg\b|weglass|faellt aus|ausfallen|lass .*\baus\b/.test(s),mov=/schieb|verleg|\bleg|pack|\bzieh|vorzieh|vorverleg|umplan/.test(s),neg=/\bkeine?n?\b|\bnicht\b|schaff|keine zeit|zu viel/.test(s);
  /* Beginn */
  if(tm&&/fang|start|beginn|\blos\b|erst um|erst ab/.test(s0)&&!mov){const d=D1?.d||base,v=hh(tm[0]*60+tm[1]),nx=steps(d)[0];if(d<day())return answer('Der Tag ist schon vorbei.');if(!nx)return answer('An dem Tag steht kein Ablauf.');remember([['days',d]]);
    const began=dayPlan(d).items.some(o=>chk(d,o.i));saveDay(x=>{if(began)x.a={i:nx.i,at:tm[0]*60+tm[1]};else{x.s=v;delete x.a}},d);return okay(`${d===day()?'Heute':nice(d,1)} geht es um ${v} Uhr ${began?'weiter':'los'}.`)}
  /* Pause */
  if(/pause/.test(s)&&!del&&!mov&&!neg){const n=s.match(/(\d+) ?(min|m\b|h\b|std|stunde)/),m=n?n[1]*(/^(h|s)/.test(n[2])?60:1):/stunde/.test(s)?60:15,d=D1?.d||base;if(m<5||m>300)return answer('Eine Pause geht von 5 bis 300 Minuten.');if(d<day())return answer('Der Tag ist schon vorbei.');remember([['days',d]]);
    const nx=steps(d)[0];saveDay(x=>{const k=nx?x.items.findIndex(o=>o.i===nx.i):x.items.length;x.items.splice(k,0,{i:'p'+Date.now().toString(36),m,k:'pause',t:'Pause'})},d);return okay(`${dur(m)} Pause eingebaut.`)}
  const at=src?.d||(D1&&!to_(D1)&&(del||neg||all||!mov&&D1.d===base)?D1.d:null),to=tgt?.d||(D1&&D1.d!==at?D1.d:null);
  /* Abhaken */
  if(/fertig|erledigt|geschafft|abhaken|hak /.test(s)&&!neg&&!del&&!to){const b=find(at);return b.length?pickB(b,'abhaken',doDone):none()}
  /* Streichen: erst einzelne Schritte, dann Blöcke */
  if(del&&!to){const d=at||base;
    if(/diese karte|die karte\b/.test(s))return answer('Eine einzelne Karte wirst du auf der Karte selbst los: Antwort zeigen, dann „Kann ich sicher, nicht mehr zeigen“.');
    const st=d<day()?[]:steps(d),kind=/pause/.test(s)?o=>o.k==='pause':/wiederhol/.test(s)&&!F?o=>/^Wiederhol/.test(o.t):/karten/.test(s)&&!F?o=>/karten/i.test(o.t):null;
    let c=kind?st.filter(kind):[];if(!kind&&!F){const m=Math.max(0,...st.map(o=>score(o.t))),mb=Math.max(0,...open_B.map(p=>score(p[4])));if(m>mb)c=st.filter(o=>score(o.t)===m)}
    if(kind&&!c.length)return answer('So einen Schritt gibt es an dem Tag nicht mehr.');
    if(c.length===1)return delStep(d,c[0]);if(c.length)return answer('Welchen Schritt soll ich rausnehmen?',c.slice(0,6).map(o=>{const D=dayPlan(d),k=D.items.findIndex(x=>x.i===o.i);return[`${hh(times(D)[k][0])} ${o.t}`,()=>delStep(d,o)]}));
    const b=find(at);return b.length?pickB(b,'streichen',doDel,all):none()}
  /* Verschieben */
  if(to&&(mov||F||all||words.length)){let b=find(at);if(!at)b=b.filter(p=>when(p)!==to).length?b.filter(p=>when(p)!==to):b;if(b.length)return pickB(b,'verschieben',x=>doMove(x,to),all);if(mov||F||all)return none()}
  if(mov){const b=find(at);if(b.length)return pickB(b,'verschieben',askDay,all);return none()}
  if(neg&&(F||all)){const b=find(at);if(b.length)return pickB(b,'ändern',x=>{const f=nextFree(x[0],plus(day(),1));answer(`Was soll mit ${names(x)} passieren?`,[...(plus(day(),1)<=exD(x[0][3])?[['Auf morgen',()=>doMove(x,plus(day(),1))]]:[]),...(f&&f!==plus(day(),1)?[[`Auf ${nice(f)}, da ist Platz`,()=>doMove(x,f)]]:[]),['Ganz streichen',()=>doDel(x)]])})}
  const id='m'+Date.now().toString(36);put('msg',id,{v:raw_.trim().slice(0,1000),d:day()});if(page==='plan')redraw();
  answer('Das kann ich hier nicht selbst ändern. Ich habe es für Claude notiert. Schreib im Chat „Lies meine Notizen“, dann kümmert er sich darum.',[['Notiz löschen',()=>{put('msg',id,{x:1});if(page==='plan')redraw();answer('Notiz gelöscht.')}]])}
$('talk').addEventListener('submit',e=>{e.preventDefault();const t=$('tki').value;$('tki').value='';$('tki').blur();talk(t)});
$('tka').addEventListener('click',e=>{const b=e.target.closest('[data-tk]');if(b)tkB[+b.dataset.tk]?.[1]()});
{const R=window.SpeechRecognition||window.webkitSpeechRecognition,b=$('tkm');if(!R)b.hidden=true;else{let r=null;b.onclick=()=>{if(r){r.stop();return}r=new R();r.lang='de-DE';r.interimResults=true;let fin='';
  r.onresult=e=>{fin=[...e.results].map(x=>x[0].transcript).join('');$('tki').value=fin};r.onerror=e=>{fin='';if(e.error!=='no-speech'&&e.error!=='aborted')answer(e.error==='not-allowed'?'Der Browser darf das Mikrofon nicht benutzen. Erlaub es in den Einstellungen der Seite.':'Diktieren klappt hier gerade nicht. Nutz das Mikrofon auf deiner Tastatur.')};
  r.onend=()=>{r=null;b.classList.remove('on');b.setAttribute('aria-pressed','false');if(fin.trim()){$('tki').value='';talk(fin)}};b.classList.add('on');b.setAttribute('aria-pressed','true');try{r.start()}catch{r=null;b.classList.remove('on')}}}}
/* Unter dem Plan: Gestrichenes und Notizen */
function planEnd(){const o=DB.ALL.filter(p=>get('plan',p[0])?.o),m=Object.keys(L.msg||{}).filter(k=>get('msg',k));
  return(o.length?`<h2>Gestrichen</h2><div class="list">${o.map(p=>`<div class="tz"><span>${p[3]}: ${p[4]}</span><button data-bk="${p[0]}">Zurückholen</button></div>`).join('')}</div>`:'')+(m.length?`<h2>Für Claude notiert</h2><div class="list">${m.map(k=>`<div class="tz"><span>${esc(get('msg',k).v)}</span><button data-md="${k}">Löschen</button></div>`).join('')}</div>`:'')}

/* Login */
const say=t=>$('le').textContent=t,store=(k,v)=>{try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}},read=k=>{try{return localStorage.getItem(k)}catch{return null}};
$('lf').onsubmit=async e=>{e.preventDefault();$('go').disabled=true;say('');token=$('pw').value.trim();
  try{const t=await(await raw('data.json')).text();store('lern-schluessel',token);store('lern-inhalt',t);$('pw').value='';start(t)}
  catch(x){token='';say(!x.status?'Keine Verbindung. Prüfe dein Internet.':'Dieser Schlüssel passt nicht. Prüfe, ob er vollständig ist und zu lernzentrale-daten gehört.')}
  $('go').disabled=false};
let sure=false;
$('out').onclick=async()=>{await sync();if(dirty.size&&!sure){sure=true;$('out').textContent='Trotzdem abmelden? Nicht übertragener Fortschritt geht verloren.';return}
  ['lern-stand','lern-schluessel','lern-inhalt'].forEach(k=>store(k,null));location.hash='';location.reload()};
function load(t){DB=JSON.parse(t);
  for(const x of DB.STACKS)CARD[x[0]]=DB.CARDS.filter(c=>c[1]===x[0]);DB.ALL=DB.PLAN;Object.defineProperty(DB,'PLAN',{get(){return this.ALL.filter(p=>!get('plan',p[0])?.o)}});EXAM=DB.ALL.filter(p=>!p[2])}
/* Neue Inhalte holen: beim Öffnen und wenn die Seite wieder sichtbar wird */
let checked=0;
async function fresh(){if(Date.now()-checked<120000)return;checked=Date.now();
  try{const t=await(await raw('data.json')).text();if(t===read('lern-inhalt'))return;store('lern-inhalt',t);
    const typing=/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName),mid=page==='karten'&&(open||tried||$('try')?.value);
    load(t);last=null;
    if(Q){const m=new Map(DB.CARDS.map(c=>[c[0],c]));Q=Q.map(c=>m.get(c[0])).filter(Boolean)}
    if(!typing&&!mid){const y=scrollY;draw();scrollTo(0,y)}}catch{checked=0}}
function start(t){load(t);
  try{const m=JSON.parse(read(mem()));if(m){L=m.L;dirty=new Set(m.d)}}catch{}
  try{const w=JSON.parse(read('lern-wahl'));if(w&&w.d===day()&&(w.S==='today'||stack(w.S))&&(w.K==='*'||DB.CHAPTERS[w.S]?.some(x=>x[0]===w.K))){S=w.S;M=w.M;K=w.K;back=w}}catch{}
  $('login').hidden=true;$('app').hidden=false;route();status('Fortschritt wird geladen …');sync(true)}
token=read('lern-schluessel')||'';const saved=read('lern-inhalt');
if(token&&saved){start(saved);fresh()}
else $('login').hidden=false;
/* Neue Version der Website: Hinweis zeigen, Code und Uhr bleiben erhalten */
if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had)return;const busy=/TEXTAREA|INPUT|SELECT/.test(document.activeElement?.tagName)||running||pick!==null;if(busy)$('neu').hidden=false;else location.reload()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{const u=()=>document.hidden||r.update().catch(()=>{});setInterval(u,60000);document.addEventListener('visibilitychange',u)},()=>{})}
$('neu').onclick=()=>location.reload();
}
