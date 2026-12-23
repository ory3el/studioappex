import test from "node:test";
import assert from "node:assert/strict";
import { criarSessao, lerSessao, cabecalhoCookie } from "../../functions/_smartmenu/sessao.js";
import { situacao } from "../../functions/_smartmenu/config.js";
import { buscarMesa, MESAS } from "../../functions/_smartmenu/mesas.js";
import { onRequest } from "../../functions/smartmenu/[[rota]].js";

const SEGREDO = "segredo-de-teste-segredo-de-teste-1234";
const INICIO = Date.UTC(2026, 0, 10, 17, 30);
const MIN30 = 30 * 60 * 1000;

test("sessão dura exatamente 30 minutos a partir do primeiro acesso", async () => {
  const s = await criarSessao("aaaaaaa", SEGREDO, INICIO);
  assert.equal((await lerSessao(s.valor, "aaaaaaa", SEGREDO, INICIO + MIN30 - 1)).estado, "ativa");
  const fim = await lerSessao(s.valor, "aaaaaaa", SEGREDO, INICIO + MIN30);
  assert.equal(fim.estado, "expirada");
  assert.equal(fim.inicio, INICIO);
});

test("cookie alterado, de outra mesa ou de outro segredo é inválido", async () => {
  const s = await criarSessao("aaaaaaa", SEGREDO, INICIO);
  const adulterado = s.valor.replace(String(INICIO), String(INICIO + 60000));
  for (const [valor, codigo, segredo] of [
    [adulterado, "aaaaaaa", SEGREDO], [s.valor, "bbbbbbb", SEGREDO], [s.valor, "aaaaaaa", `${SEGREDO}x`], ["lixo", "aaaaaaa", SEGREDO],
  ]) assert.equal((await lerSessao(valor, codigo, segredo, INICIO)).estado, "invalida");
});

test("cookie persiste muito além da sessão e não é legível pela página", () => {
  const c = cabecalhoCookie("aaaaaaa", "v");
  for (const atributo of ["Max-Age=31536000", "HttpOnly", "Secure", "SameSite=Lax", "Path=/smartmenu"]) assert.ok(c.includes(atributo), atributo);
});

test("mesas: só códigos cadastrados, sem números repetidos", () => {
  for (const ruim of ["valueOf", "zzzzzzz", "", null, "../admin"]) assert.equal(buscarMesa(ruim), null);
  const numeros = Object.values(MESAS).map((m) => m.numero);
  assert.equal(new Set(numeros).size, numeros.length);
});

test("indicador de funcionamento usa o fuso do restaurante", () => {
  assert.equal(situacao(Date.parse("2026-12-22T21:00:00-03:00")).aberto, true); // terça à noite
  assert.equal(situacao(Date.parse("2026-12-21T12:00:00-03:00")).aberto, false); // segunda, fechado
});

test("sem segredo forte ou sem senha de administração, nada é liberado", async () => {
  const chamar = (caminho, env) => onRequest({ request: new Request(`https://x.test${caminho}`), env, next: () => new Response("estatico") });
  const codigo = Object.keys(MESAS)[0];
  assert.equal((await chamar(`/smartmenu/${codigo}`, {})).status, 500);
  assert.equal((await chamar(`/smartmenu/${codigo}`, { SESSION_SECRET: "curto" })).status, 500);
  assert.equal((await chamar("/smartmenu/admin", { SESSION_SECRET: SEGREDO })).status, 503);
  assert.equal((await chamar("/smartmenu/qr-codes/x.png", { SESSION_SECRET: SEGREDO })).status, 503);
});
