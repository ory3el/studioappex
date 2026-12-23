// Todas as requisições em /smartmenu/* passam por aqui (Cloudflare Pages Functions).
import { CONFIG, situacao } from "../_smartmenu/config.js";
import { MESAS, buscarMesa } from "../_smartmenu/mesas.js";
import { CATEGORIAS, PROMOCOES, ITENS } from "../_smartmenu/cardapio.js";
import { criarSessao, lerSessao, lerCookie, nomeCookie, cabecalhoCookie } from "../_smartmenu/sessao.js";
import { paginaApp, paginaExpirada, paginaSimples, paginaAdmin } from "../_smartmenu/paginas.js";

const TELAS = new Set(["cardapio", "pedido", "garcom", "conta", "promocoes", "informacoes"]);

const CABECALHOS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
const CABECALHOS_HTML = {
  ...CABECALHOS,
  "Content-Type": "text/html; charset=utf-8",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; " +
    "media-src 'self' blob:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
};

const html = (corpo, status = 200, extras = {}) =>
  new Response(corpo, { status, headers: { ...CABECALHOS_HTML, ...extras } });
const json = (dados, status = 200, extras = {}) =>
  new Response(JSON.stringify(dados), { status, headers: { ...CABECALHOS, "Content-Type": "application/json; charset=utf-8", ...extras } });
const redirecionar = (destino, status = 302, extras = {}) =>
  new Response(null, { status, headers: { ...CABECALHOS, Location: destino, ...extras } });

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const [primeiro, segundo, ...resto] = url.pathname.slice(CONFIG.base.length).split("/").filter(Boolean);

  if (primeiro === "assets") return next();
  if (primeiro === "admin" || primeiro === "qr-codes") return areaAdmin(context, url, primeiro, segundo);

  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    return html(paginaSimples("Configuração incompleta",
      "Defina a variável SESSION_SECRET (32 caracteres ou mais) no projeto do Cloudflare Pages e publique novamente.",
      "triangle-alert"), 500);
  }

  if (primeiro === "api") return api(context, url, resto.length ? null : segundo);

  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });

  if (!primeiro) {
    return html(paginaSimples("Escaneie o QR Code da sua mesa",
      "Use a câmera do celular no QR Code disponibilizado na mesa para abrir o atendimento."));
  }

  const mesa = buscarMesa(primeiro);
  if (!mesa || resto.length) {
    return html(paginaSimples("QR Code não reconhecido",
      "Este endereço não corresponde a nenhuma mesa. Escaneie o QR Code da sua mesa ou chame um atendente."), 404);
  }
  if (segundo && !TELAS.has(segundo)) return redirecionar(`${CONFIG.base}/${mesa.codigo}`);

  const agora = Date.now();
  let sessao = await lerSessao(lerCookie(request, nomeCookie(mesa.codigo)), mesa.codigo, env.SESSION_SECRET, agora);
  const extras = {};

  // Só o PRIMEIRO acesso cria sessão. Cookie vencido ou adulterado nunca gera outra.
  if (sessao.estado === "ausente" && request.method === "GET") {
    const nova = await criarSessao(mesa.codigo, env.SESSION_SECRET, agora);
    sessao = { estado: "ativa", ...nova };
    extras["Set-Cookie"] = cabecalhoCookie(mesa.codigo, nova.valor);
  }

  if (sessao.estado !== "ativa") return html(paginaExpirada(mesa));
  return html(paginaApp(mesa, sessao, situacao(agora), agora), 200, extras);
}

/* ---------- API ---------- */

async function api({ request, env }, url, recurso) {
  const mesa = buscarMesa(url.searchParams.get("mesa"));
  if (!mesa) return json({ erro: "mesa-invalida" }, 404);

  const metodo = { sessao: "GET", cardapio: "GET", acoes: "POST", reabrir: "POST" }[recurso];
  if (!metodo) return json({ erro: "nao-encontrado" }, 404);
  if (request.method !== metodo) return json({ erro: "metodo" }, 405, { Allow: metodo });

  let corpo;
  if (metodo === "POST") {
    // Bloqueia envios vindos de outros sites.
    if (request.headers.get("Origin") !== url.origin) return json({ erro: "origem" }, 403);
    if (!request.headers.get("Content-Type")?.startsWith("application/json")) return json({ erro: "formato" }, 415);
    const bruto = await request.text();
    if (bruto.length > 4000) return json({ erro: "formato" }, 413);
    try { corpo = JSON.parse(bruto); } catch { return json({ erro: "formato" }, 400); }
    if (!corpo || typeof corpo !== "object") return json({ erro: "formato" }, 400);
  }

  const agora = Date.now();
  const sessao = await lerSessao(lerCookie(request, nomeCookie(mesa.codigo)), mesa.codigo, env.SESSION_SECRET, agora);

  if (recurso === "reabrir") return reabrir(env, mesa, sessao, corpo, agora);

  // Daqui para baixo, tudo exige sessão válida no servidor.
  if (sessao.estado !== "ativa") return json({ erro: "sessao-expirada" }, 401);

  if (recurso === "sessao") return json({ expira: sessao.expira, agora, situacao: situacao(agora) });
  if (recurso === "cardapio") return json({ categorias: CATEGORIAS, promocoes: PROMOCOES });
  return acao(corpo, agora);
}

/** Nova sessão a partir do texto lido pela câmera na tela de sessão expirada. */
async function reabrir(env, mesa, sessao, corpo, agora) {
  // Uma sessão em andamento nunca é prorrogada.
  if (sessao.estado === "ativa") return json({ erro: "sessao-ativa" }, 409);

  let lido;
  try { lido = new URL(String(corpo.leitura)); } catch { return json({ erro: "qr-desconhecido" }, 422); }
  const m = new RegExp(`^${CONFIG.base}/([a-z0-9]{7})/?$`).exec(lido.pathname);
  if (lido.origin !== CONFIG.origemPublica || lido.search || lido.hash || lido.username || !m || !buscarMesa(m[1])) {
    return json({ erro: "qr-desconhecido" }, 422);
  }
  if (m[1] !== mesa.codigo) return json({ erro: "outra-mesa" }, 422);

  const nova = await criarSessao(mesa.codigo, env.SESSION_SECRET, agora);
  return json({ ok: true, expira: nova.expira }, 200, { "Set-Cookie": cabecalhoCookie(mesa.codigo, nova.valor) });
}

/** Ações de demonstração: validam a entrada e confirmam, sem enviar nada a sistemas externos. */
function acao(corpo, agora) {
  if (corpo.tipo === "garcom" || corpo.tipo === "conta") return json({ ok: true, registradoEm: agora });
  if (corpo.tipo !== "pedido" || !Array.isArray(corpo.itens) || !corpo.itens.length || corpo.itens.length > 40) {
    return json({ erro: "formato" }, 400);
  }
  const itens = [];
  for (const { id, qtd } of corpo.itens.map((i) => i ?? {})) {
    const item = ITENS.get(id);
    if (!item || !Number.isInteger(qtd) || qtd < 1 || qtd > 20) return json({ erro: "item-invalido" }, 400);
    itens.push({ id, nome: item.nome, qtd, preco: item.preco }); // preço sempre do servidor
  }
  const total = itens.reduce((soma, i) => soma + i.preco * i.qtd, 0);
  return json({ ok: true, pedido: { numero: String(agora).slice(-4), itens, total, enviadoEm: agora } });
}

/* ---------- Área administrativa de demonstração ---------- */

async function iguais(a, b) {
  const [x, y] = await Promise.all([a, b].map((v) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(v))));
  const u = new Uint8Array(x), v = new Uint8Array(y);
  return u.reduce((dif, byte, i) => dif | (byte ^ v[i]), 0) === 0;
}

async function areaAdmin(context, url, secao, sub) {
  const { request, env, next } = context;
  if (!env.ADMIN_PASSWORD) {
    return html(paginaSimples("Área administrativa desativada",
      "Defina a variável ADMIN_PASSWORD no projeto do Cloudflare Pages e publique novamente para ver os QR Codes.",
      "triangle-alert"), 503);
  }
  let senha = "";
  try {
    const [tipo, valor] = (request.headers.get("Authorization") ?? "").split(" ");
    if (tipo === "Basic") {
      const texto = new TextDecoder().decode(Uint8Array.from(atob(valor), (c) => c.charCodeAt(0)));
      senha = texto.slice(texto.indexOf(":") + 1);
    }
  } catch { /* cabeçalho malformado: trata como sem senha */ }
  if (!senha || !(await iguais(senha, env.ADMIN_PASSWORD))) {
    return new Response("Acesso restrito.", {
      status: 401,
      headers: { ...CABECALHOS, "Content-Type": "text/plain; charset=utf-8", "WWW-Authenticate": 'Basic realm="SmartTable", charset="UTF-8"' },
    });
  }

  if (secao === "qr-codes") return next();

  if (sub === "simular-expiracao" && request.method === "POST") {
    if (request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });
    const mesa = buscarMesa((await request.formData()).get("mesa"));
    if (!mesa || !env.SESSION_SECRET) return new Response(null, { status: 400 });
    const vencida = await criarSessao(mesa.codigo, env.SESSION_SECRET, Date.now() - CONFIG.duracaoSessaoMs);
    return redirecionar(`${CONFIG.base}/admin?expirada=${mesa.codigo}`, 303,
      { "Set-Cookie": cabecalhoCookie(mesa.codigo, vencida.valor) });
  }
  if (sub) return redirecionar(`${CONFIG.base}/admin`);

  const simulada = buscarMesa(url.searchParams.get("expirada"));
  return html(paginaAdmin(MESAS, simulada && `Sessão da Mesa ${simulada.numero} marcada como expirada neste navegador.`));
}
