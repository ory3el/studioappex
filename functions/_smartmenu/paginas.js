// HTML das páginas. Sem scripts ou estilos embutidos, para permitir uma CSP restrita.
import { CONFIG, urlDaMesa } from "./config.js";
import { ICONES } from "./icones.js";

const A = `${CONFIG.base}/assets`;

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const documento = ({ titulo, classe = "", corpo, script, atributos = "" }) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="${classe === "expirada" ? "#ffffff" : "#f4f3f6"}">
<title>${esc(titulo)}</title>
<link rel="stylesheet" href="${A}/app.css">
${script ? `<script type="module" src="${A}/${script}"></script>` : ""}
</head>
<body class="${classe}"${atributos}>
${corpo}
</body>
</html>`;

const blocoExpirada = (mesa) => `<main class="expirada-tela">
  <section class="expirada-aviso" data-parte="aviso">
    <div class="selo-qr">${ICONES["qr-code"]}</div>
    <h1>Sua sessão expirou!</h1>
    <p>Por segurança, o acesso à mesa foi encerrado após 30 minutos.</p>
    <p>Para continuar utilizando o SmartTable, escaneie novamente o QR Code disponibilizado na sua mesa.</p>
    <p class="erro" data-parte="erro" role="alert" hidden></p>
    <button type="button" class="botao principal" data-acao="escanear">${ICONES.camera}<span>Escanear QR Code novamente</span></button>
  </section>
  <section class="leitor" data-parte="leitor" hidden>
    <h2>Aponte para o QR Code da Mesa ${esc(mesa.numero)}</h2>
    <div class="visor"><video muted playsinline></video><div class="mira" aria-hidden="true"></div></div>
    <p class="leitor-status" data-parte="status" role="status" aria-live="polite"></p>
    <button type="button" class="botao secundario" data-acao="cancelar">Cancelar</button>
  </section>
</main>`;

export const paginaExpirada = (mesa) => documento({
  titulo: "Sessão expirada",
  classe: "expirada",
  script: "expirada.js",
  atributos: ` data-mesa="${esc(mesa.codigo)}"`,
  corpo: blocoExpirada(mesa),
});

export function paginaApp(mesa, sessao, situacaoAtual, agora) {
  const estado = {
    mesa: { codigo: mesa.codigo, numero: mesa.numero },
    sessao: { id: sessao.sid, inicio: sessao.inicio, expira: sessao.expira },
    agora,
    situacao: situacaoAtual,
    restaurante: CONFIG.restaurante,
  };
  return documento({
    titulo: `${CONFIG.restaurante.nome}, Mesa ${mesa.numero}`,
    script: "app.js",
    atributos: ` data-mesa="${esc(mesa.codigo)}"`,
    corpo: `<div id="app" aria-busy="true"><div class="carregando" role="status"><span class="giro"></span>Abrindo a Mesa ${esc(mesa.numero)}</div></div>
<div id="avisos" role="status" aria-live="polite"></div>
<noscript><p class="sem-js">Ative o JavaScript do navegador para usar o cardápio digital.</p></noscript>
<template id="tela-expirada">${blocoExpirada(mesa)}</template>
<script type="application/json" id="estado">${JSON.stringify(estado).replaceAll("<", "\\u003c")}</script>`,
  });
}

export const paginaSimples = (titulo, mensagem, icone = "qr-code") => documento({
  titulo,
  classe: "expirada",
  corpo: `<main class="expirada-tela"><section class="expirada-aviso">
    <div class="selo-qr">${ICONES[icone]}</div>
    <h1>${esc(titulo)}</h1>
    <p>${esc(mensagem)}</p>
  </section></main>`,
});

export function paginaAdmin(mesas, aviso) {
  const cartoes = Object.entries(mesas).map(([codigo, { numero }]) => {
    const arquivo = `${CONFIG.base}/qr-codes/mesa-${numero}-${codigo}`;
    return `<li class="cartao-qr">
      <h2>Mesa ${esc(numero)}</h2>
      <img src="${arquivo}.svg" alt="QR Code da Mesa ${esc(numero)}" width="220" height="220">
      <a class="url" href="${esc(CONFIG.base)}/${esc(codigo)}">${esc(urlDaMesa(codigo))}</a>
      <div class="linha-botoes">
        <a class="botao secundario" href="${arquivo}.png" target="_blank" rel="noopener">${ICONES["external-link"]}<span>Abrir</span></a>
        <a class="botao secundario" href="${arquivo}.png" download>${ICONES.download}<span>PNG</span></a>
        <a class="botao secundario" href="${arquivo}.svg" download>${ICONES.download}<span>SVG</span></a>
      </div>
      <form method="post" action="${CONFIG.base}/admin/simular-expiracao">
        <input type="hidden" name="mesa" value="${esc(codigo)}">
        <button class="botao discreto" type="submit">${ICONES.timer}<span>Simular sessão expirada</span></button>
      </form>
    </li>`;
  }).join("");
  return documento({
    titulo: "QR Codes das mesas",
    classe: "admin",
    corpo: `<main class="admin-tela">
    <h1>QR Codes das mesas</h1>
    <p>Demonstração. "Simular sessão expirada" vale só para este navegador: depois, abra o endereço da mesa.</p>
    ${aviso ? `<p class="faixa">${esc(aviso)}</p>` : ""}
    <ul class="grade-qr">${cartoes}</ul>
  </main>`,
  });
}
