// Copia a biblioteca de leitura de QR Code e gera os ícones Lucide usados pelo app.
// Só é preciso rodar de novo se atualizar as dependências ou acrescentar um ícone.
import { copyFileSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

const raiz = new URL("../", import.meta.url);
const vendor = new URL("smartmenu/assets/vendor/", raiz);
mkdirSync(vendor, { recursive: true });
for (const arquivo of ["qr-scanner.min.js", "qr-scanner-worker.min.js", "LICENSE"]) {
  copyFileSync(new URL(`node_modules/qr-scanner/${arquivo}`, import.meta.url), new URL(arquivo, vendor));
}

const NOMES = [
  "book-open", "shopping-bag", "concierge-bell", "receipt-text", "badge-percent", "info",
  "qr-code", "chevron-right", "chevron-left", "plus", "minus", "check", "clock", "camera",
  "map-pin", "credit-card", "wifi", "download", "external-link", "triangle-alert", "timer",
];
const icones = Object.fromEntries(NOMES.map((nome) => {
  const svg = readFileSync(new URL(`node_modules/lucide-static/icons/${nome}.svg`, import.meta.url), "utf8")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s*class="[^"]*"/, ' class="icone" aria-hidden="true" focusable="false"')
    .replace(/\s*(width|height)="24"/g, "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
  return [nome, svg];
}));
const modulo = `// Gerado por smartmenu-tools/preparar-vendor.mjs. Ícones Lucide (licença ISC), https://lucide.dev\nexport const ICONES = ${JSON.stringify(icones, null, 2)};\n`;
writeFileSync(new URL("smartmenu/assets/icones.js", raiz), modulo);
writeFileSync(new URL("functions/_smartmenu/icones.js", raiz), modulo);
console.log(`vendor ok, ${NOMES.length} ícones`);
