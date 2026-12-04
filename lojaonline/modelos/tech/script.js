const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const R=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const ld=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch(e){return d}},sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const H=document.documentElement,mq=matchMedia('(prefers-color-scheme:dark)'),rm=matchMedia('(prefers-reduced-motion:reduce)');
const CT=[['Áudio','audio',232],['Relógios','watch',20],['Câmeras','camera',285],['Notebooks','laptop',215],['Casa inteligente','home',45],['Games','game',150]];
const P=[['Aura One',0,599.9,749.9,4.8,312,'Mais vendido',232],['Aura Mini',0,349.9,0,4.6,128,'Novidade',200],['Tempo S2',1,1290,1590,4.7,204,'Oferta',20],['Tempo Active',1,799.9,0,4.5,91,'',165],['Lume 24',2,3490,0,4.9,57,'Novidade',285],['Lume Go',2,1890,2290,4.4,76,'Oferta',340],['Nimbus 14',3,5990,6990,4.8,143,'Mais vendido',215],['Nimbus Air',3,4590,0,4.6,88,'Novidade',250],['Brilho Hub',4,189.9,249.9,4.5,402,'Oferta',45],['Brilho Lâmpada',4,79.9,0,4.4,518,'Mais vendido',60],['Pad Pro',5,399.9,499.9,4.7,265,'Oferta',150],['Pad Lite',5,229.9,0,4.3,61,'Novidade',310]].map((a,i)=>({id:i,n:a[0],c:CT[a[1]][0],i:CT[a[1]][1],p:a[2],o:a[3],r:a[4],v:a[5],t:a[6],h:a[7]}));
let C=ld('ss-cart',{}),F=new Set(ld('ss-fav',[])),S={tab:'all',cat:'',q:''},DK='',tm;
const toast=m=>{const t=$('#ts');t.textContent=m;t.classList.add('on');clearTimeout(tm);tm=setTimeout(()=>t.classList.remove('on'),2600)};
function theme(p,anim){H.dataset.pref=p;if(anim&&!rm.matches){H.classList.add('tt');setTimeout(()=>H.classList.remove('tt'),450)}H.dataset.mode=p=='dark'||p=='auto'&&mq.matches?'dark':'light';$$('.th button').forEach(b=>b.setAttribute('aria-checked',b.dataset.t==p))}
const TH=[['light','sun','Claro'],['auto','half','Automático'],['dark','moon','Escuro']].map(a=>`<button role="radio" data-t="${a[0]}" aria-label="${a[2]}" title="${a[2]}"><svg class="i"><use href="#${a[1]}"/></svg></button>`).join('');
$$('.th').forEach(t=>t.innerHTML=TH);theme(H.dataset.pref||'light');
mq.addEventListener('change',()=>{if(H.dataset.pref=='auto')theme('auto')});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.1});
const rv=()=>$$('.rv:not(.in)').forEach(e=>io.observe(e));
const star=r=>`<span class="rt" role="img" aria-label="Nota ${r} de 5">${[1,2,3,4,5].map(i=>`<svg class="i${i<=Math.round(r)?' on':''}"><use href="#star"/></svg>`).join('')}</span>`;
const card=(p,i)=>{const f=F.has(p.id);return `<article class="card rv" style="--h:${p.h};--i:${i%8}"><div class="art">${p.t?`<span class="tag t${p.t[0]}">${p.t}</span>`:''}<button class="fv${f?' on':''}" data-f="${p.id}" aria-pressed="${f}" aria-label="Favoritar ${p.n}"><svg class="i"><use href="#heart"/></svg></button><svg class="pi"><use href="#${p.i}"/></svg></div><div class="bd"><small>${p.c}</small><h3>${p.n}</h3><div class="rr">${star(p.r)}<span>${String(p.r).replace('.',',')} (${p.v})</span></div><div class="pr"><b>${R(p.p)}</b>${p.o?`<s>${R(p.o)}</s><u>-${Math.round((1-p.p/p.o)*100)}%</u>`:''}</div><button class="btn add" data-a="${p.id}">Adicionar ao carrinho</button></div></article>`};
function vit(){const k=S.q.toLowerCase();let l=P.filter(p=>(!S.cat||p.c==S.cat)&&(!k||(p.n+' '+p.c).toLowerCase().includes(k)));
if(S.tab=='best')l=[...l].sort((a,b)=>b.v-a.v);if(S.tab=='new')l=l.filter(p=>p.t=='Novidade');
$('#gr').innerHTML=l.length?l.map(card).join(''):'<p class="em">Nada encontrado por aqui. <button class="lk" data-reset>Limpar filtros</button></p>';
$('#chips').innerHTML=['Todas',...CT.map(c=>c[0])].map(c=>{const v=c=='Todas'?'':c;return `<button data-cat="${v}" aria-pressed="${S.cat==v}">${c}</button>`}).join('');
$$('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab==S.tab));
const n=$('#inf');n.textContent=S.q?'Resultados para “'+S.q+'”. ':'';if(S.q){const b=document.createElement('button');b.className='lk';b.dataset.reset='';b.textContent='Limpar busca';n.append(b)}rv()}
const sync=()=>$$('[data-f]').forEach(b=>{const on=F.has(+b.dataset.f);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
function cnt(){const n=Object.values(C).reduce((a,b)=>a+b,0),c=$('#cc'),f=$('#fc');c.textContent=n;c.hidden=!n;f.textContent=F.size;f.hidden=!F.size}
function add(id,d=1){C[id]=(C[id]||0)+d;if(C[id]<=0)delete C[id];sv('ss-cart',C);cnt();if(d>0){const e=$('#cc');e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');toast(P[id].n+' adicionado ao carrinho')}if(DK=='cart')fill()}
function fill(){const b=$('#db'),ft=h=>$('#df').innerHTML=h;
if(DK=='acc'){ft('');b.innerHTML='<form class="fm" id="lf"><label>E-mail<input type="email" required></label><label>Senha<input type="password" required minlength="6"></label><button class="btn">Entrar</button><p class="em">Demonstração: nenhuma conta é criada ou enviada a servidor.</p></form>';return}
const ids=DK=='cart'?Object.keys(C).map(Number).filter(i=>P[i]):[...F];
if(!ids.length){ft('');b.innerHTML=`<p class="em">${DK=='cart'?'Seu carrinho está vazio.':'Você ainda não favoritou nada.'} <button class="lk" data-go="#vitrine">Ver a vitrine</button></p>`;return}
b.innerHTML=ids.map(id=>{const p=P[id];return `<div class="it" style="--h:${p.h}"><div class="art"><svg class="pi"><use href="#${p.i}"/></svg></div><div><b>${p.n}</b><div>${R(p.p)}</div>${DK=='cart'?`<div class="q"><button data-q="${id},-1" aria-label="Diminuir quantidade">−</button>${C[id]}<button data-q="${id},1" aria-label="Aumentar quantidade">+</button></div>`:`<button class="lk" data-a="${id}">Adicionar ao carrinho</button>`}</div><button class="ib" data-${DK=='cart'?'rm':'f'}="${id}" aria-label="Remover ${p.n}"><svg class="i"><use href="#x"/></svg></button></div>`}).join('');
if(DK=='cart'){const t=ids.reduce((s,id)=>s+P[id].p*C[id],0);ft(`<div class="tot"><span>Subtotal</span><b>${R(t)}</b></div><small>${t>=299?'Frete grátis aplicado.':'Faltam '+R(299-t)+' para o frete grátis.'}</small><button class="btn" data-co>Finalizar compra</button>`)}else ft('')}
function drawer(k){DK=k;$('#dt').textContent={cart:'Carrinho',fav:'Favoritos',acc:'Entrar'}[k];fill();$('#ov').classList.add('on');const d=$('#dr');d.classList.add('on');d.inert=false;$('#dx').focus()}
function close(){$('#ov').classList.remove('on');const d=$('#dr');d.classList.remove('on');d.inert=true;DK=''}
const q=$('#q'),sg=$('#sg');
function find(v){S.q=v;S.cat='';S.tab='all';sg.hidden=true;vit();$('#vitrine').scrollIntoView()}
q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase(),m=v.length<2?[]:P.filter(p=>(p.n+' '+p.c).toLowerCase().includes(v)).slice(0,5);sg.hidden=!m.length;sg.innerHTML=m.map(p=>`<li><button type="button" data-s="${p.n}"><span>${p.n}<small>${p.c}</small></span><b>${R(p.p)}</b></button></li>`).join('')});
document.addEventListener('click',e=>{const t=e.target.closest('[data-a],[data-f],[data-d],[data-t],[data-tab],[data-cat],[data-q],[data-rm],[data-reset],[data-soon],[data-s],[data-go],[data-co],#mb,#dx,#ov');
if(!t){sg.hidden=true;return}const D=t.dataset;
if(t.id=='mb'){const o=$('#nv').classList.toggle('on');t.setAttribute('aria-expanded',o);return}
if(t.id=='dx'||t.id=='ov')return close();
if(D.a!=null){add(+D.a);if(t.classList.contains('add')){t.classList.add('ok');t.textContent='Adicionado ✓';setTimeout(()=>{t.classList.remove('ok');t.textContent='Adicionar ao carrinho'},1300)}}
else if(D.f!=null){const id=+D.f;F.has(id)?F.delete(id):F.add(id);sv('ss-fav',[...F]);cnt();sync();if(DK=='fav')fill();toast(F.has(id)?'Salvo nos favoritos':'Removido dos favoritos')}
else if(D.d){$('#nv').classList.remove('on');drawer(D.d)}
else if(D.t){theme(D.t,1);try{localStorage.setItem('ss-theme',D.t)}catch(x){}}
else if(D.tab){S.tab=D.tab;vit()}
else if(D.cat!=null){S.cat=D.cat;S.q='';q.value='';vit()}
else if(D.q){const[a,b]=D.q.split(',');add(+a,+b)}
else if(D.rm!=null){delete C[D.rm];sv('ss-cart',C);cnt();fill()}
else if(D.reset!=null){S.q='';S.cat='';q.value='';vit()}
else if(D.soon!=null){e.preventDefault();toast('Esta página ainda não existe na demonstração.')}
else if(D.s){q.value=D.s;find(D.s)}
else if(D.co!=null)toast('Demonstração: o checkout ainda não está conectado.');
if(D.go){close();$(D.go).scrollIntoView()}});
$('#nv').addEventListener('click',e=>{if(e.target.tagName=='A')e.currentTarget.classList.remove('on')});
$('#sf').addEventListener('submit',e=>{e.preventDefault();find(q.value.trim())});
document.addEventListener('submit',e=>{const i=e.target.id;if(i=='lf'){e.preventDefault();close();toast('Login simulado. Nenhuma conta foi criada.')}if(i=='nf'){e.preventDefault();$('#nm').textContent='Cadastro simulado: nesta demonstração nenhum e-mail é enviado ou guardado.';e.target.reset()}});
document.addEventListener('keydown',e=>{if(e.key=='Escape'){close();sg.hidden=true}});
$('#ct').innerHTML=CT.map((c,i)=>`<button class="cat rv" style="--h:${c[2]};--i:${i}" data-cat="${c[0]}" data-go="#vitrine"><span><b>${c[0]}</b><small>${P.filter(p=>p.c==c[0]).length} produtos</small></span><svg><use href="#${c[1]}"/></svg></button>`).join('');
$('#of').innerHTML=P.filter(p=>p.o).sort((a,b)=>b.o/b.p-a.o/a.p).slice(0,4).map(card).join('');
const cd=()=>{const n=new Date(),e=new Date(n);e.setHours(24,0,0,0);const s=Math.floor((e-n)/1e3);$('#cd').textContent=[s/3600|0,s/60%60|0,s%60].map(x=>String(x).padStart(2,'0')).join(':')};cd();setInterval(cd,1000);
vit();cnt();rv();
