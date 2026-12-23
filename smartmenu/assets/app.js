// Interface do SmartTable Mini. O controle de sessão daqui é só visual e de conveniência:
// quem autoriza de verdade é o servidor, em cada chamada à API.
import { ICONES } from "./icones.js";
import { iniciarTelaExpirada } from "./leitor.js";

const estado = JSON.parse(document.getElementById("estado").textContent);
const { mesa, sessao, restaurante } = estado;
const BASE = `/smartmenu/${mesa.codigo}`;
const app = document.getElementById("app");
const avisos = document.getElementById("avisos");
const modeloExpirada = document.getElementById("tela-expirada").content;

let situacao = estado.situacao;
let conteudo = null; // cardápio e promoções
let falhaConteudo = false;
let categoria = "entradas";
let expirada = false;

/* ---------- Sessão ---------- */

// Duas referências de tempo (monotônica e de parede, ajustada ao servidor): vale a que vencer antes.
const desvio = estado.agora - Date.now();
const fim = performance.now() + (sessao.expira - estado.agora);
const restante = () => Math.min(fim - performance.now(), sessao.expira - (Date.now() + desvio));

class SessaoExpirada extends Error {}

function expirar() {
  if (expirada) return;
  expirada = true;
  clearInterval(relogio);
  try { localStorage.removeItem(CHAVE); } catch { /* armazenamento indisponível */ }
  history.replaceState(null, "", BASE);
  document.title = "Sessão expirada";
  document.querySelector('meta[name="theme-color"]').content = "#ffffff";
  document.body.className = "expirada";
  document.body.replaceChildren(modeloExpirada.cloneNode(true));
  window.scrollTo(0, 0);
  iniciarTelaExpirada(mesa.codigo);
}

const valida = () => {
  if (!expirada && restante() <= 0) expirar();
  return !expirada;
};

async function api(recurso, corpo) {
  if (!valida()) throw new SessaoExpirada();
  const resposta = await fetch(`/smartmenu/api/${recurso}?mesa=${mesa.codigo}`, corpo && {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo),
  });
  if (resposta.status === 401) { expirar(); throw new SessaoExpirada(); }
  if (!resposta.ok) throw new Error(`api ${resposta.status}`);
  return resposta.json();
}

async function conferirNoServidor() {
  try {
    ({ situacao } = await api("sessao"));
  } catch { /* sem rede: o prazo local continua valendo */ }
}

/* ---------- Dados desta sessão neste aparelho ---------- */

const CHAVE = `smartmenu:${mesa.codigo}`;

function carregarLoja() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo?.sessao === sessao.id) return salvo;
  } catch { /* começa vazio */ }
  return { sessao: sessao.id, carrinho: {}, pedidos: [], garcom: null, conta: null };
}
const loja = carregarLoja();
const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(loja)); } catch { /* segue só na memória */ } };

/* ---------- Utilidades ---------- */

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const reais = (centavos) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const itens = () => new Map(conteudo?.categorias.flatMap((c) => c.itens).map((i) => [i.id, i]));
const noCarrinho = () => Object.values(loja.carrinho).reduce((a, b) => a + b, 0);
const totalCarrinho = () => {
  const mapa = itens();
  return Object.entries(loja.carrinho).reduce((s, [id, qtd]) => s + (mapa.get(id)?.preco ?? 0) * qtd, 0);
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

function avisar(mensagem) {
  const el = document.createElement("p");
  el.className = "aviso";
  el.innerHTML = ICONES.check;
  el.append(mensagem);
  avisos.replaceChildren(el);
  setTimeout(() => el.remove(), 2600);
}

/* ---------- Telas ---------- */

const situacaoHTML = () =>
  `<p class="situacao ${situacao.aberto ? "aberto" : "fechado"}"><i></i>${esc(situacao.texto)}</p>`;

const atalho = (tela, icone, titulo, descricao, classe = "") => `
  <a class="atalho ${classe}" href="${BASE}/${tela}" data-link>
    <span class="atalho-icone">${ICONES[icone]}</span>
    <span class="atalho-texto"><strong>${titulo}</strong><small>${descricao}</small></span>
  </a>`;

function inicio() {
  const n = noCarrinho();
  return `
    <header class="topo">
      <div><h1>${esc(restaurante.nome)}</h1><p>${esc(restaurante.descricao)}</p></div>
    </header>
    <section class="marcador" aria-label="Sua mesa">
      <div class="marcador-linha">
        <p class="marcador-mesa">Mesa <strong>${esc(mesa.numero)}</strong></p>
        ${situacaoHTML()}
      </div>
      <progress max="1800000" value="${Math.max(0, restante())}" aria-label="Tempo restante da sessão"></progress>
      <p class="marcador-prazo"><span>Atendimento liberado até ${hora(sessao.expira)}</span><span data-resta>${restaTexto()}</span></p>
    </section>
    <nav class="menu" aria-label="Atendimento">
      ${atalho("cardapio", "book-open", "Cardápio", "Pratos, bebidas e sobremesas", "destaque")}
      ${atalho("pedido", "shopping-bag", "Meu pedido", n ? plural(n, "item para enviar", "itens para enviar") : "Itens e andamento")}
      ${atalho("garcom", "concierge-bell", "Chamar garçom", "Atendimento na mesa")}
      ${atalho("conta", "receipt-text", "Pedir a conta", "Fechar e pagar")}
      ${atalho("promocoes", "badge-percent", "Promoções", "Ofertas e sugestões")}
      ${atalho("informacoes", "info", "Informações", "Horários, endereço e pagamento", "largo")}
    </nav>`;
}

const restaTexto = () => {
  const min = Math.ceil(Math.max(0, restante()) / 60000);
  return `Restam ${min} min`;
};

const moldura = (titulo, miolo) => `
  <header class="barra-topo">
    <a href="${BASE}" data-link class="voltar">${ICONES["chevron-left"]}<span>Início</span></a>
    <span class="etiqueta-mesa">Mesa ${esc(mesa.numero)}</span>
  </header>
  <h1 class="titulo">${titulo}</h1>
  ${miolo}`;

const esperando = () => falhaConteudo
  ? `<div class="vazio">${ICONES["triangle-alert"]}<p>Não foi possível carregar. Confira a internet.</p>
     <button type="button" class="botao secundario" data-acao="recarregar">Tentar novamente</button></div>`
  : `<div class="esqueleto" role="status" aria-label="Carregando"><i></i><i></i><i></i><i></i></div>`;

function controleQtd(id, nome) {
  const qtd = loja.carrinho[id] ?? 0;
  const mais = `<button type="button" class="redondo cheio" data-acao="mais" data-id="${id}" aria-label="Adicionar ${esc(nome)}">${ICONES.plus}</button>`;
  if (!qtd) return `<div class="quantidade">${mais}</div>`;
  return `<div class="quantidade">
    <button type="button" class="redondo" data-acao="menos" data-id="${id}" aria-label="Remover ${esc(nome)}">${ICONES.minus}</button>
    <output aria-label="Quantidade">${qtd}</output>${mais}</div>`;
}

function cardapio() {
  if (!conteudo) return moldura("Cardápio", esperando());
  const atual = conteudo.categorias.find((c) => c.id === categoria) ?? conteudo.categorias[0];
  const n = noCarrinho();
  return moldura("Cardápio", `
    <div class="abas" role="group" aria-label="Categorias">
      ${conteudo.categorias.map((c) => `<button type="button" data-acao="categoria" data-id="${c.id}" aria-pressed="${c.id === atual.id}">${esc(c.nome)}</button>`).join("")}
    </div>
    <ul class="lista ${n ? "com-barra" : ""}">
      ${atual.itens.map((i) => `<li class="prato">
        <div><h2>${esc(i.nome)}</h2><p>${esc(i.descricao)}</p><strong>${reais(i.preco)}</strong></div>
        ${controleQtd(i.id, i.nome)}
      </li>`).join("")}
    </ul>
    ${n ? `<a class="barra-pedido" href="${BASE}/pedido" data-link><span>Ver meu pedido (${n})</span><strong>${reais(totalCarrinho())}</strong></a>` : ""}`);
}

const ETAPAS = ["Recebido", "Em preparo", "A caminho"];
const etapaDe = (pedido) => {
  const passado = Date.now() + desvio - pedido.enviadoEm;
  return passado < 60000 ? 0 : passado < 240000 ? 1 : 2;
};

function pedido() {
  if (!conteudo) return moldura("Meu pedido", esperando());
  const mapa = itens();
  const escolhidos = Object.entries(loja.carrinho).filter(([id]) => mapa.has(id));
  const rascunho = escolhidos.length ? `
    <section class="bloco">
      <h2>Para enviar</h2>
      <ul>${escolhidos.map(([id, qtd]) => `<li class="linha-item">
        <div><h3>${esc(mapa.get(id).nome)}</h3><p>${reais(mapa.get(id).preco * qtd)}</p></div>${controleQtd(id, mapa.get(id).nome)}</li>`).join("")}</ul>
      <p class="total"><span>Total</span><strong>${reais(totalCarrinho())}</strong></p>
      <button type="button" class="botao principal" data-acao="enviar">Enviar pedido</button>
    </section>` : "";
  const enviados = [...loja.pedidos].reverse().map((p) => {
    const etapa = etapaDe(p);
    return `<section class="bloco">
      <h2>Pedido ${esc(p.numero)}, às ${hora(p.enviadoEm)}</h2>
      <ol class="etapas">${ETAPAS.map((nome, i) => `<li class="${i <= etapa ? "feita" : ""}" ${i === etapa ? 'aria-current="step"' : ""}>${nome}</li>`).join("")}</ol>
      <ul>${p.itens.map((i) => `<li class="resumo"><span>${i.qtd}× ${esc(i.nome)}</span><span>${reais(i.preco * i.qtd)}</span></li>`).join("")}</ul>
    </section>`;
  }).join("");
  if (!rascunho && !enviados) {
    return moldura("Meu pedido", `<div class="vazio">${ICONES["shopping-bag"]}<p>Você ainda não escolheu nenhum item.</p>
      <a class="botao principal" href="${BASE}/cardapio" data-link>Abrir o cardápio</a></div>`);
  }
  return moldura("Meu pedido", `${rascunho}${enviados}<p class="nota">Demonstração: os pedidos não são enviados à cozinha.</p>`);
}

const opcoes = (nome, lista) => `<fieldset class="opcoes"><legend>${nome === "motivo" ? "Como podemos ajudar?" : "Como você quer pagar?"}</legend>
  ${lista.map((texto, i) => `<label><input type="radio" name="${nome}" value="${esc(texto)}" ${i ? "" : "checked"}><span>${esc(texto)}</span></label>`).join("")}</fieldset>`;

const confirmado = (titulo, texto, acao, rotulo) => `<div class="confirmado">
  <span class="selo-ok">${ICONES.check}</span><h2>${titulo}</h2><p>${texto}</p>
  <button type="button" class="botao secundario" data-acao="${acao}">${rotulo}</button></div>`;

function garcom() {
  if (loja.garcom) {
    return moldura("Chamar garçom", confirmado("Garçom chamado",
      `Solicitação registrada às ${hora(loja.garcom)} para a Mesa ${esc(mesa.numero)}.`, "nova-chamada", "Fazer outra chamada")
      + `<p class="nota">Demonstração: a equipe não recebe este aviso.</p>`);
  }
  return moldura("Chamar garçom", `
    ${opcoes("motivo", ["Tirar uma dúvida", "Talheres ou guardanapos", "Outro assunto"])}
    <button type="button" class="botao principal" data-acao="chamar">${ICONES["concierge-bell"]}<span>Chamar garçom</span></button>`);
}

function conta() {
  if (loja.conta) {
    return moldura("Pedir a conta", confirmado("Conta solicitada",
      `Pedido de fechamento registrado às ${hora(loja.conta.em)}. Pagamento em ${esc(loja.conta.forma)}.`, "nova-conta", "Alterar solicitação")
      + `<p class="nota">Demonstração: a equipe não recebe este aviso.</p>`);
  }
  const subtotal = loja.pedidos.reduce((s, p) => s + p.total, 0);
  const servico = Math.round(subtotal * 0.1);
  return moldura("Pedir a conta", `
    <section class="bloco">
      ${subtotal ? `<p class="resumo"><span>Consumo</span><span>${reais(subtotal)}</span></p>
        <p class="resumo"><span>Serviço de 10% (opcional)</span><span>${reais(servico)}</span></p>
        <p class="total"><span>Total estimado</span><strong>${reais(subtotal + servico)}</strong></p>`
      : `<p>Nenhum pedido enviado pelo celular nesta sessão. O garçom confere o valor na mesa.</p>`}
    </section>
    ${opcoes("forma", ["Pix", "Cartão", "Dinheiro"])}
    <button type="button" class="botao principal" data-acao="fechar">${ICONES["receipt-text"]}<span>Pedir a conta</span></button>`);
}

function promocoes() {
  if (!conteudo) return moldura("Promoções", esperando());
  return moldura("Promoções", `<ul class="promos">${conteudo.promocoes.map((p) => `<li class="bloco">
    <p class="promo-destaque">${esc(p.destaque)}</p><h2>${esc(p.titulo)}</h2><p>${esc(p.descricao)}</p><small>${esc(p.quando)}</small></li>`).join("")}</ul>`);
}

function informacoes() {
  const dias = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const ordem = [1, 2, 3, 4, 5, 6, 0];
  const bloco = (icone, titulo, corpo) => `<section class="bloco"><h2 class="com-icone">${ICONES[icone]}${titulo}</h2>${corpo}</section>`;
  return moldura("Informações", `
    ${bloco("clock", "Horários", `<ul>${ordem.map((d) => `<li class="resumo"><span>${dias[d]}</span><span>${restaurante.horarios[d]?.join(" às ") ?? "Fechado"}</span></li>`).join("")}</ul>`)}
    ${bloco("map-pin", "Endereço", `<p>${esc(restaurante.endereco)}</p>`)}
    ${bloco("credit-card", "Formas de pagamento", `<p>${restaurante.pagamentos.map(esc).join(", ")}</p>`)}
    ${bloco("wifi", "Wi-Fi", `<p>Rede ${esc(restaurante.wifi.rede)}. Senha: ${esc(restaurante.wifi.senha)}.</p>`)}
    ${bloco("timer", "Sua sessão", `<p>Iniciada às ${hora(sessao.inicio)}. Expira às ${hora(sessao.expira)}.</p>`)}`);
}

const TELAS = { "": inicio, cardapio, pedido, garcom, conta, promocoes, informacoes };
const telaAtual = () => location.pathname.slice(BASE.length).split("/").filter(Boolean)[0] ?? "";

function desenhar({ animar = false } = {}) {
  if (!valida()) return;
  const foco = document.activeElement?.closest?.("[data-acao]");
  app.innerHTML = `<main class="tela ${animar ? "entrando" : ""}">${(TELAS[telaAtual()] ?? inicio)()}</main>`;
  app.removeAttribute("aria-busy");
  if (foco && !animar) {
    const { acao, id } = foco.dataset;
    app.querySelector(`[data-acao="${acao}"]${id ? `[data-id="${id}"]` : ""}`)?.focus({ preventScroll: true });
  }
}

async function carregarConteudo() {
  falhaConteudo = false;
  desenhar();
  try {
    conteudo = await api("cardapio");
  } catch (e) {
    if (e instanceof SessaoExpirada) return;
    falhaConteudo = true;
  }
  desenhar();
}

/* ---------- Ações ---------- */

async function enviar(botao, corpo, aoConfirmar) {
  botao.disabled = true;
  botao.innerHTML = `<span class="giro"></span><span>Enviando</span>`;
  try {
    aoConfirmar(await api("acoes", corpo));
    salvar();
    desenhar();
  } catch (e) {
    if (e instanceof SessaoExpirada) return;
    desenhar();
    avisos.innerHTML = `<p class="aviso falha">Não foi possível enviar. Tente novamente.</p>`;
    setTimeout(() => avisos.replaceChildren(), 3500);
  }
}

const marcado = (nome) => app.querySelector(`input[name="${nome}"]:checked`)?.value;

const ACOES = {
  categoria: (b) => { categoria = b.dataset.id; },
  mais: (b) => { loja.carrinho[b.dataset.id] = Math.min(20, (loja.carrinho[b.dataset.id] ?? 0) + 1); },
  menos: (b) => { if (--loja.carrinho[b.dataset.id] < 1) delete loja.carrinho[b.dataset.id]; },
  "nova-chamada": () => { loja.garcom = null; },
  "nova-conta": () => { loja.conta = null; },
  recarregar: () => { carregarConteudo(); },
  enviar: (b) => enviar(b, { tipo: "pedido", itens: Object.entries(loja.carrinho).map(([id, qtd]) => ({ id, qtd })) }, (r) => {
    loja.pedidos.push(r.pedido);
    loja.carrinho = {};
    avisar("Pedido enviado");
  }),
  chamar: (b) => enviar(b, { tipo: "garcom", motivo: marcado("motivo") }, (r) => { loja.garcom = r.registradoEm; }),
  fechar: (b) => {
    const forma = marcado("forma");
    return enviar(b, { tipo: "conta", forma }, (r) => { loja.conta = { em: r.registradoEm, forma }; });
  },
};

function navegar(caminho) {
  if (!valida()) return;
  history.pushState(null, "", caminho);
  window.scrollTo(0, 0);
  desenhar({ animar: true });
  conferirNoServidor();
}

document.addEventListener("click", (evento) => {
  if (expirada) return;
  const link = evento.target.closest("a[data-link]");
  if (link) {
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey) return;
    evento.preventDefault();
    navegar(link.getAttribute("href"));
    return;
  }
  const botao = evento.target.closest("[data-acao]");
  if (!botao || !valida()) return;
  const { acao } = botao.dataset;
  ACOES[acao]?.(botao);
  if (!["enviar", "chamar", "fechar", "recarregar"].includes(acao)) { salvar(); desenhar(); }
});

window.addEventListener("popstate", () => {
  if (expirada) return history.replaceState(null, "", BASE);
  desenhar({ animar: true });
  conferirNoServidor();
});

const retomar = () => { if (document.visibilityState === "visible" && valida()) conferirNoServidor(); };
document.addEventListener("visibilitychange", retomar);
window.addEventListener("pageshow", (e) => { if (e.persisted) retomar(); });
window.addEventListener("online", retomar);

let etapasVistas = "";
const relogio = setInterval(() => {
  if (!valida()) return;
  const barra = app.querySelector("progress");
  if (barra) barra.value = restante();
  const resta = app.querySelector("[data-resta]");
  if (resta) resta.textContent = restaTexto();
  if (telaAtual() === "pedido") {
    const etapas = loja.pedidos.map(etapaDe).join();
    if (etapas !== etapasVistas) { etapasVistas = etapas; desenhar(); }
  }
}, 1000);

if (valida()) carregarConteudo();
