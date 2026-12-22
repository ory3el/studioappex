(()=>{
const app=document.getElementById('app'),code=location.pathname.replace(/^\/|\/$/g,''),icon=n=>`<i data-lucide="${n}"></i>`,brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let inicio,expirada=false,stream,pedido=[],enviado=false;
const draw=h=>{app.innerHTML=h;lucide.createIcons();scrollTo(0,0)};
const centro=(t,p)=>draw(`<div class="centro">${icon('qr-code')}<h2>${t}</h2><p>${p}</p></div>`);
if(!Object.hasOwn(MESAS,code))return centro('Escaneie o QR Code da mesa','Este endereço não corresponde a nenhuma mesa.');
inicio=Sessao.abrir(code);
if(!inicio)return centro('Ative os cookies','Eles são necessários para abrir o atendimento da mesa.');
const mesa=String(MESAS[code]).padStart(2,'0');
const MENU=[['cardapio','utensils','Cardápio','Pratos e bebidas'],['pedido','receipt','Meu pedido','Itens e andamento'],['garcom','bell-ring','Chamar garçom','Atendimento na mesa'],['conta','wallet','Pedir a conta','Fechar consumo'],['promo','percent','Promoções','Ofertas de hoje'],['info','info','Informações','Horários e endereço']];
const PRATOS=[['Bruschetta da casa',24],['Risoto de cogumelos',58],['Filé ao molho de vinho',72],['Limonada de capim-limão',14],['Pudim de doce de leite',19]];
const item=t=>`<div class="item">${t}</div>`;
function guard(){if(!expirada&&!Sessao.valida(code,inicio)){expirada=true;pedido=[];telaFim()}return !expirada}
function home(){const h=new Date().getHours();
 draw(`<h1>Casa Araucária</h1><small>${h>=11&&h<23?'🟢 Aberto agora':'🔴 Fechado, abre às 11h'}</small><div class="mesa"><b>Mesa ${mesa}</b><small id="t"></small></div><div class="grid">${MENU.map(([v,i,t,d])=>`<button data-v="${v}">${icon(i)}<b>${t}</b><small>${d}</small></button>`).join('')}</div>`);tick()}
function view(v){const acao=(p,rotulo,ok)=>`<p>${p}</p><button class="pri" data-ok="${ok}">${rotulo}</button>`;let h;
 if(v==='cardapio')h=PRATOS.map(([n,p],i)=>item(`<span>${n}<br><small>${brl(p)}</small></span><button data-add="${i}">Adicionar</button>`)).join('');
 if(v==='pedido')h=pedido.length?pedido.map(i=>item(`<span>${PRATOS[i][0]}</span><small>${brl(PRATOS[i][1])}</small>`)).join('')+`<h2>Total ${brl(pedido.reduce((s,i)=>s+PRATOS[i][1],0))}</h2>`+(enviado?'<p class="ok">Pedido enviado (demonstração)</p>':acao('','Enviar pedido','Pedido enviado (demonstração)')):'<p>Nenhum item ainda. Abra o Cardápio para escolher.</p>';
 if(v==='garcom')h=acao('A equipe vai até a sua mesa.','Chamar garçom','Garçom chamado (demonstração)');
 if(v==='conta')h=acao('O fechamento é feito pela equipe.','Pedir a conta','Conta solicitada (demonstração)');
 if(v==='promo')h=item('Risoto + limonada por R$ 64')+item('Sobremesa em dobro às terças');
 if(v==='info')h=item('Todos os dias, 11h às 23h')+item('Rua das Flores, 100 (fictício)')+item('Pix, débito e crédito');
 draw(`<button data-v="home">Voltar</button><h2>${MENU.find(m=>m[0]===v)[2]}</h2>${h}<div id="msg" aria-live="polite"></div>`)}
app.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.id==='scan')return escanear();if(b.id==='cancel')return telaFim();
 if(!guard())return;const d=b.dataset;
 if(d.v)d.v==='home'?home():view(d.v);
 if(d.add){pedido.push(+d.add);enviado=false;b.textContent='Adicionado ✓'}
 if(d.ok){if(d.ok.startsWith('Pedido'))enviado=true;b.disabled=true;document.getElementById('msg').innerHTML=`<p class="ok">${d.ok}</p>`}});
function parar(){stream?.getTracks().forEach(t=>t.stop());stream=null}
function telaFim(msg=''){parar();document.body.className='fim';draw(`${icon('qr-code')}<h1>Sua sessão expirou!</h1><p>Por segurança, o acesso à mesa foi encerrado após 30 minutos.</p><p>Para continuar utilizando o SmartTable, escaneie novamente o QR Code disponibilizado na sua mesa.</p><button class="pri" id="scan">Escanear QR Code novamente</button><p role="alert">${msg}</p>`)}
async function escanear(){
 document.body.className='';draw('<p>Aponte para o QR Code da mesa.</p><video playsinline muted></video><button id="cancel">Cancelar</button>');
 const video=app.querySelector('video'),c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
 try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
  if(!video.isConnected)return s.getTracks().forEach(t=>t.stop());
  stream=s;video.srcObject=s;await video.play();
 }catch{return telaFim('Não foi possível usar a câmera. Libere a permissão e use HTTPS.')}
 (function ler(){if(!stream||!video.isConnected)return;
  if(video.videoWidth){c.width=video.videoWidth;c.height=video.videoHeight;x.drawImage(video,0,0);
   const q=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height);
   if(q?.data){let u;try{u=new URL(q.data)}catch{}
    if(u?.origin===location.origin&&u.pathname==='/'+code){parar();inicio=Sessao.criar(code);expirada=false;enviado=false;return home()}
    return telaFim('Este QR Code não é o da sua mesa.')}}
  requestAnimationFrame(ler)})()}
function tick(){if(expirada||!guard())return;const t=document.getElementById('t');if(t)t.textContent=`Sessão: ${Math.ceil((Sessao.DURACAO-(Date.now()-inicio))/6e4)} min`}
setInterval(tick,1000);['pageshow','focus','visibilitychange'].forEach(n=>addEventListener(n,tick));
if(guard())home();
})();
