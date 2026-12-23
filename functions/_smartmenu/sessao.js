// Controle de sessão. O cookie guarda o horário do primeiro acesso, assinado com HMAC:
// o cliente consegue ver o valor, mas não alterá-lo (e o JavaScript da página nem o lê).
import { CONFIG } from "./config.js";

const texto = new TextEncoder();
const UM_ANO_S = 365 * 24 * 60 * 60; // o cookie sobrevive à sessão de propósito

export const nomeCookie = (codigo) => `stm_${codigo}`;

const chave = (segredo) =>
  crypto.subtle.importKey("raw", texto.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

const paraBase64Url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

function deBase64Url(valor) {
  try {
    return Uint8Array.from(atob(valor.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

const dados = (inicio, sid) => ({ inicio, sid, expira: inicio + CONFIG.duracaoSessaoMs });

export async function criarSessao(codigo, segredo, agora = Date.now()) {
  const sid = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const corpo = `1.${agora}.${sid}`;
  const assinatura = await crypto.subtle.sign("HMAC", await chave(segredo), texto.encode(`${codigo}.${corpo}`));
  return { valor: `${corpo}.${paraBase64Url(assinatura)}`, ...dados(agora, sid) };
}

/** estado: "ausente" | "ativa" | "expirada" | "invalida" */
export async function lerSessao(valor, codigo, segredo, agora = Date.now()) {
  if (valor === null) return { estado: "ausente" };
  const m = /^1\.(\d{13})\.([a-f0-9]{16})\.([A-Za-z0-9_-]{43})$/.exec(valor);
  const assinatura = m && deBase64Url(m[3]);
  const integra = assinatura && await crypto.subtle.verify(
    "HMAC", await chave(segredo), assinatura, texto.encode(`${codigo}.1.${m[1]}.${m[2]}`),
  );
  if (!integra) return { estado: "invalida" };
  const sessao = dados(Number(m[1]), m[2]);
  return { estado: agora < sessao.expira ? "ativa" : "expirada", ...sessao };
}

export function lerCookie(request, nome) {
  for (const par of (request.headers.get("Cookie") ?? "").split(";")) {
    const i = par.indexOf("=");
    if (i > 0 && par.slice(0, i).trim() === nome) return par.slice(i + 1).trim();
  }
  return null;
}

export const cabecalhoCookie = (codigo, valor) =>
  `${nomeCookie(codigo)}=${valor}; Path=${CONFIG.base}; Max-Age=${UM_ANO_S}; HttpOnly; Secure; SameSite=Lax`;
