// Gera o PNG e o SVG de cada mesa a partir da URL pública completa e confere a leitura do PNG.
import { mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from "node:fs";
import { randomInt } from "node:crypto";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { MESAS } from "../functions/_smartmenu/mesas.js";
import { urlDaMesa } from "../functions/_smartmenu/config.js";

if (process.argv.includes("--novo-codigo")) {
  const alfabeto = "abcdefghijklmnopqrstuvwxyz0123456789";
  let codigo;
  do codigo = Array.from({ length: 7 }, () => alfabeto[randomInt(alfabeto.length)]).join("");
  while (Object.hasOwn(MESAS, codigo));
  console.log(codigo);
  process.exit(0);
}

const destino = new URL("../smartmenu/qr-codes/", import.meta.url);
mkdirSync(destino, { recursive: true });
for (const antigo of readdirSync(destino)) {
  if (/^mesa-.*\.(png|svg)$/.test(antigo)) unlinkSync(new URL(antigo, destino));
}

const opcoes = { errorCorrectionLevel: "Q", margin: 4, color: { dark: "#000000", light: "#ffffff" } };
for (const [codigo, { numero }] of Object.entries(MESAS)) {
  const url = urlDaMesa(codigo);
  const nome = `mesa-${numero}-${codigo}`;
  await QRCode.toFile(new URL(`${nome}.png`, destino).pathname, url, { ...opcoes, width: 1024 });
  writeFileSync(new URL(`${nome}.svg`, destino), await QRCode.toString(url, { ...opcoes, type: "svg" }));

  const { data, width, height } = PNG.sync.read(readFileSync(new URL(`${nome}.png`, destino)));
  const lido = jsQR(new Uint8ClampedArray(data), width, height)?.data;
  if (lido !== url) throw new Error(`${nome}: a leitura devolveu "${lido}", esperado "${url}"`);
  console.log(`Mesa ${numero}  ${url}  (leitura conferida)`);
}
