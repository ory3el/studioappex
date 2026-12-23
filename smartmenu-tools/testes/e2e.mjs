// Os 10 cenários obrigatórios, num navegador real contra o emulador do Cloudflare Pages.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { MESAS } from "../../functions/_smartmenu/mesas.js";
import { urlDaMesa } from "../../functions/_smartmenu/config.js";
import { criarSessao } from "../../functions/_smartmenu/sessao.js";

const RAIZ = new URL("../../", import.meta.url).pathname;
const PORTA = 8799;
const ORIGEM = `http://localhost:${PORTA}`;
const SEGREDO = "somente-para-teste-local-0000000000000";
const SENHA = "senha-somente-teste";
const MIN30 = 30 * 60 * 1000;
const FOTOS = process.env.FOTOS;
const codigo = (numero) => Object.keys(MESAS).find((c) => MESAS[c].numero === numero);
const M08 = codigo("08"), M02 = codigo("02");
const URL08 = `${ORIGEM}/smartmenu/${M08}`;
const tmp = mkdtempSync(join(tmpdir(), "smartmenu-"));
const png = (numero) => join(RAIZ, `smartmenu/qr-codes/mesa-${numero}-${codigo(numero)}.png`);

// Vídeo que faz o papel da câmera apontada para o QR Code impresso.
function video(numero) {
  const saida = join(tmp, `${numero}.y4m`);
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-loop", "1", "-i", png(numero), "-t", "2", "-r", "10",
    "-vf", "scale=340:340,pad=640:480:150:70:white,format=yuv420p", saida]);
  return saida;
}

const servidor = spawn(join(RAIZ, "smartmenu-tools/node_modules/.bin/wrangler"),
  ["pages", "dev", ".", "--port", String(PORTA), "--compatibility-date=2026-01-01",
    "--binding", `SESSION_SECRET=${SEGREDO}`, "--binding", `ADMIN_PASSWORD=${SENHA}`],
  { cwd: RAIZ, detached: true, stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });

const navegadores = [];
const errosDePagina = [];
async function novoContexto(numeroNaCamera, opcoes = {}) {
  const browser = await chromium.launch({ args: numeroNaCamera
    ? ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${video(numeroNaCamera)}`] : [] });
  navegadores.push(browser);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "pt-BR", ...opcoes });
  if (numeroNaCamera) await context.grantPermissions(["camera"], { origin: ORIGEM });
  const page = await context.newPage();
  page.on("pageerror", (e) => errosDePagina.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy|Uncaught/.test(m.text())) errosDePagina.push(m.text()); });
  return { context, page };
}

const cookieDe = async (context, c = M08) => (await context.cookies()).find((k) => k.name === `stm_${c}`);
const inicioDe = async (context, c = M08) => Number((await cookieDe(context, c)).value.split(".")[1]);
async function envelhecer(context, idadeMs, c = M08) {
  const s = await criarSessao(c, SEGREDO, Date.now() - idadeMs);
  await context.addCookies([{ name: `stm_${c}`, value: s.valor, domain: "localhost", path: "/smartmenu", httpOnly: true, secure: true, sameSite: "Lax", expires: Math.floor(Date.now() / 1000) + 86400 }]);
}
const foto = async (page, nome) => { if (FOTOS) { await page.waitForTimeout(400); await page.screenshot({ path: join(FOTOS, `${nome}.png`) }); } };
const menuVisivel = (page) => page.locator("nav.menu").waitFor({ timeout: 15000 });
async function exigirBloqueada(page) {
  await page.getByRole("heading", { name: "Sua sessão expirou!" }).waitFor({ timeout: 15000 });
  assert.equal(await page.locator("nav.menu, a[data-link], .barra-pedido").count(), 0, "sobrou funcionalidade na tela");
  assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), "rgb(255, 255, 255)");
  assert.ok(await page.evaluate(() => document.querySelector(".expirada-tela").getBoundingClientRect().height >= innerHeight));
}

let passou = 0;
async function cenario(nome, fn) {
  await fn();
  passou++;
  console.log(`ok  ${nome}`);
}

try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${ORIGEM}/smartmenu/`)).ok) break; } catch { /* subindo */ }
    if (i > 60) throw new Error("o servidor local não subiu");
    await new Promise((r) => setTimeout(r, 500));
  }
  if (FOTOS) mkdirSync(FOTOS, { recursive: true });
  const { context, page } = await novoContexto("08");
  let inicio, prazo;

  await cenario("1. QR da Mesa 08 abre a página da Mesa 08", async () => {
    await page.goto(URL08);
    await menuVisivel(page);
    assert.match(await page.locator(".marcador-mesa").innerText(), /Mesa\s*08/);
    assert.equal(await page.locator(".atalho").count(), 6);
    await foto(page, "01-inicio");
  });

  await cenario("2. endereços seguem https://studioappex.pages.dev/smartmenu/", async () => {
    for (const { numero } of Object.values(MESAS)) {
      const img = PNG.sync.read(readFileSync(png(numero)));
      const lido = jsQR(new Uint8ClampedArray(img.data), img.width, img.height).data;
      assert.equal(lido, urlDaMesa(codigo(numero)));
      assert.ok(lido.startsWith("https://studioappex.pages.dev/smartmenu/"));
    }
    const links = await page.locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    assert.ok(links.every((h) => h.startsWith("/smartmenu/")), links.join());
  });

  await cenario("3. horário inicial gravado em cookie persistente", async () => {
    inicio = await inicioDe(context);
    assert.ok(Math.abs(Date.now() - inicio) < 15000);
    const c = await cookieDe(context);
    assert.ok(c.httpOnly && c.secure && c.expires - Date.now() / 1000 > 300 * 86400);
    prazo = await page.locator(".marcador-prazo span").first().innerText();
  });

  await cenario("4. atualizar não reinicia a sessão", async () => {
    await page.waitForTimeout(1200);
    await page.reload();
    await menuVisivel(page);
    assert.equal(await inicioDe(context), inicio);
    assert.equal(await page.locator(".marcador-prazo span").first().innerText(), prazo);
  });

  await cenario("5. navegar e usar as telas mantém o mesmo horário", async () => {
    const inicioTela = () => page.getByRole("link", { name: "Início" }).click();
    await page.getByRole("link", { name: /^Cardápio/ }).click();
    await page.getByRole("button", { name: "Pratos" }).click();
    await page.getByRole("button", { name: "Adicionar Moqueca de peixe" }).click();
    await page.getByRole("button", { name: "Adicionar Moqueca de peixe" }).click();
    await page.getByRole("button", { name: "Bebidas" }).click();
    await page.getByRole("button", { name: "Adicionar Suco de jabuticaba" }).click();
    await foto(page, "02-cardapio");
    await page.getByRole("link", { name: /Ver meu pedido/ }).click();
    assert.match(await page.locator(".total").innerText(), /194,00/);
    await page.getByRole("button", { name: "Enviar pedido" }).click();
    await page.getByText("Recebido").waitFor();
    await foto(page, "03-pedido");
    await inicioTela();
    await page.getByRole("link", { name: /Chamar garçom/ }).click();
    await page.getByRole("button", { name: "Chamar garçom" }).click();
    await page.getByRole("heading", { name: "Garçom chamado" }).waitFor();
    await inicioTela();
    await page.getByRole("link", { name: /Pedir a conta/ }).click();
    await foto(page, "04-conta");
    await page.getByRole("button", { name: "Pedir a conta" }).click();
    await page.getByRole("heading", { name: "Conta solicitada" }).waitFor();
    await inicioTela();
    await page.getByRole("link", { name: /Promoções/ }).click();
    await page.getByText("Almoço executivo").waitFor();
    await inicioTela();
    await page.getByRole("link", { name: /Informações/ }).click();
    await page.getByRole("heading", { name: "Endereço" }).waitFor();
    await page.goBack();
    await menuVisivel(page);
    assert.equal(await inicioDe(context), inicio);
  });

  await cenario("6. ao completar 30 minutos a interface é substituída", async () => {
    await envelhecer(context, MIN30 - 5000);
    await page.goto(URL08);
    await menuVisivel(page);
    await page.evaluate(() => { window.semRecarga = true; });
    await exigirBloqueada(page);
    assert.ok(await page.evaluate(() => window.semRecarga), "a troca deve ocorrer sem recarregar");
    await foto(page, "05-expirada");
    await page.goBack().catch(() => {});
    await exigirBloqueada(page);
  });

  await cenario("7. URL antiga continua bloqueada, na tela e na API", async () => {
    const antes = (await cookieDe(context)).value;
    for (const sufixo of ["", "/cardapio", "/pedido", "/conta"]) {
      await page.goto(URL08 + sufixo);
      await exigirBloqueada(page);
    }
    await page.reload();
    await exigirBloqueada(page);
    assert.equal((await cookieDe(context)).value, antes);
    const status = await page.evaluate(async (m) => {
      const post = (corpo) => fetch(`/smartmenu/api/acoes?mesa=${m}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
      return Promise.all([fetch(`/smartmenu/api/sessao?mesa=${m}`), fetch(`/smartmenu/api/cardapio?mesa=${m}`), post({ tipo: "garcom" }), post({ tipo: "conta" }),
        post({ tipo: "pedido", itens: [{ id: "cafe", qtd: 1 }] })]).then((rs) => rs.map((r) => r.status));
    }, M08);
    assert.deepEqual(status, [401, 401, 401, 401, 401]);
  });

  await cenario("8a. câmera em outro QR (Mesa 02) não renova a Mesa 08", async () => {
    const outro = await novoContexto("02");
    await envelhecer(outro.context, MIN30 + 1000);
    const antes = (await cookieDe(outro.context)).value;
    await outro.page.goto(URL08);
    await outro.page.getByRole("button", { name: "Escanear QR Code novamente" }).click();
    await outro.page.getByText("Este QR Code é de outra mesa").waitFor({ timeout: 20000 });
    await foto(outro.page, "08-leitor");
    assert.equal((await cookieDe(outro.context)).value, antes);
    await outro.page.getByRole("button", { name: "Cancelar" }).click();
    await exigirBloqueada(outro.page);
  });

  await cenario("8b. ler o QR da mesa pela câmera abre uma nova sessão", async () => {
    const antes = await inicioDe(context);
    await page.getByRole("button", { name: "Escanear QR Code novamente" }).click();
    await page.getByText("Centralize o QR Code").or(page.getByText("Mesa liberada")).first().waitFor({ timeout: 20000 });
    await menuVisivel(page);
    assert.ok((await inicioDe(context)) > antes + MIN30 - 10000);
    assert.equal(page.url(), URL08);
    await page.getByRole("link", { name: /Meu pedido/ }).click();
    await page.getByText("Você ainda não escolheu nenhum item.").waitFor();
  });

  await cenario("8c. o servidor recusa renovações indevidas", async () => {
    const reabrir = (p, leitura) => p.evaluate(async ([m, leitura]) => (await fetch(`/smartmenu/api/reabrir?mesa=${m}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leitura }) })).status, [M08, leitura]);
    const ativo = await inicioDe(context);
    assert.equal(await reabrir(page, urlDaMesa(M08)), 409, "sessão ativa não pode ser prorrogada");
    assert.equal(await inicioDe(context), ativo);
    await envelhecer(context, MIN30 + 1000);
    for (const falso of [`https://exemplo.com/smartmenu/${M08}`, `${urlDaMesa(M08)}?x=1`, urlDaMesa(M02), "texto qualquer"]) {
      assert.equal(await reabrir(page, falso), 422, falso);
    }
    const semOrigem = await fetch(`${ORIGEM}/smartmenu/api/reabrir?mesa=${M08}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://outro.site" }, body: JSON.stringify({ leitura: urlDaMesa(M08) }) });
    assert.equal(semOrigem.status, 403);
    const c = await cookieDe(context);
    await context.addCookies([{ ...c, value: c.value.replace(/\.(\d{13})\./, `.${Date.now()}.`) }]);
    await page.goto(URL08);
    await exigirBloqueada(page);
  });

  await cenario("9. cada QR identifica a sua mesa", async () => {
    const { page: p } = await novoContexto();
    for (const [c, { numero }] of Object.entries(MESAS)) {
      await p.goto(`${ORIGEM}/smartmenu/${c}`);
      await menuVisivel(p);
      assert.match(await p.locator(".marcador-mesa").innerText(), new RegExp(`Mesa\\s*${numero}`));
    }
  });

  await cenario("10. acesso direto e atualização em qualquer rota (emulador local do Pages)", async () => {
    const { page: p } = await novoContexto();
    for (const tela of ["cardapio", "pedido", "garcom", "conta", "promocoes", "informacoes"]) {
      const r = await p.goto(`${URL08}/${tela}`);
      assert.equal(r.status(), 200, tela);
      await p.locator("h1.titulo").waitFor();
      assert.equal((await p.reload()).status(), 200);
    }
    for (const caminho of ["/smartmenu", "/smartmenu/", `/smartmenu/${M08}/`]) assert.equal((await fetch(ORIGEM + caminho)).status, 200, caminho);
    assert.equal((await fetch(`${ORIGEM}/smartmenu/zzzzzzz`)).status, 404);
  });

  await cenario("extra: área administrativa protegida, imagens e simulação de expiração", async () => {
    const qr = `${ORIGEM}/smartmenu/qr-codes/mesa-08-${M08}.png`;
    assert.equal((await fetch(`${ORIGEM}/smartmenu/admin`)).status, 401);
    assert.equal((await fetch(qr)).status, 401);
    const errada = `Basic ${Buffer.from("admin:errada").toString("base64")}`;
    assert.equal((await fetch(`${ORIGEM}/smartmenu/admin`, { headers: { Authorization: errada } })).status, 401);
    const { context: c, page: p } = await novoContexto(undefined, { httpCredentials: { username: "admin", password: SENHA } });
    await p.goto(`${ORIGEM}/smartmenu/admin`);
    assert.equal(await p.locator(".cartao-qr").count(), Object.keys(MESAS).length);
    assert.ok(await p.locator(".cartao-qr img").evaluateAll((imgs) => imgs.every((i) => i.complete && i.naturalWidth > 0)));
    await foto(p, "06-admin");
    const [download] = await Promise.all([p.waitForEvent("download"), p.locator(".cartao-qr", { hasText: "Mesa 08" }).getByRole("link", { name: "PNG" }).click()]);
    assert.ok(readFileSync(await download.path()).equals(readFileSync(png("08"))));
    await p.locator(".cartao-qr", { hasText: "Mesa 08" }).getByRole("button", { name: "Simular sessão expirada" }).click();
    await p.getByText("marcada como expirada").waitFor();
    assert.ok(Date.now() - (await inicioDe(c)) >= MIN30);
    await p.goto(URL08);
    await exigirBloqueada(p);
  });

  await cenario("extra: tela de 320 px sem rolagem lateral", async () => {
    const { page: p } = await novoContexto(undefined, { viewport: { width: 320, height: 568 } });
    for (const tela of ["", "/cardapio", "/conta", "/informacoes"]) {
      await p.goto(URL08 + tela);
      await p.locator(".tela").waitFor();
      await p.waitForTimeout(500);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tela);
      if (!tela) await foto(p, "07-tela-pequena");
    }
  });

  assert.deepEqual(errosDePagina, []);
  console.log(`\n${passou} verificações concluídas, sem erros de página ou de CSP.`);
} finally {
  await Promise.all(navegadores.map((b) => b.close()));
  try { process.kill(-servidor.pid); } catch { /* já encerrado */ }
}
