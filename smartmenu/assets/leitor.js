// Tela de sessão expirada: leitura do QR Code pela câmera. Quem decide se abre nova sessão é o servidor.
import { ICONES } from "./icones.js";

const MENSAGENS_CAMERA = {
  NotAllowedError: "O acesso à câmera foi negado. Libere a câmera nas permissões do navegador e toque no botão novamente.",
  NotFoundError: "Nenhuma câmera foi encontrada neste aparelho.",
  NotReadableError: "A câmera está em uso por outro aplicativo. Feche-o e tente novamente.",
  SemSuporte: "Este navegador não permite usar a câmera. Abra o endereço no Safari ou no Chrome.",
};

// Lê um quadrado central grande, o mesmo que a mira mostra na tela.
function regiaoDeLeitura(video) {
  const lado = Math.round(Math.min(video.videoWidth, video.videoHeight) * 0.85);
  return {
    x: Math.round((video.videoWidth - lado) / 2), y: Math.round((video.videoHeight - lado) / 2),
    width: lado, height: lado, downScaledWidth: 600, downScaledHeight: 600,
  };
}

export function iniciarTelaExpirada(codigo) {
  const parte = (nome) => document.querySelector(`[data-parte="${nome}"]`);
  const aviso = parte("aviso"), leitor = parte("leitor"), status = parte("status"), erro = parte("erro");
  const video = leitor.querySelector("video");
  let scanner = null, fluxo = null, tentativa = 0, ocupado = false, ultima = { texto: "", quando: 0 };

  const dizer = (mensagem, tipo = "") => {
    status.className = `leitor-status ${tipo}`;
    status.innerHTML = tipo === "sucesso" ? ICONES.check : "";
    status.append(mensagem);
  };

  function desligarCamera() {
    scanner?.destroy();
    scanner = null;
    fluxo?.getTracks().forEach((t) => t.stop());
    fluxo = null;
    video.srcObject = null;
  }

  function voltar(mensagem) {
    tentativa++;
    desligarCamera();
    leitor.hidden = true;
    aviso.hidden = false;
    erro.hidden = !mensagem;
    erro.textContent = mensagem ?? "";
  }

  async function abrir() {
    const minha = ++tentativa;
    aviso.hidden = true;
    leitor.hidden = false;
    ocupado = false;
    dizer("Autorize o uso da câmera.");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: "SemSuporte" });
      const novo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (minha !== tentativa) return novo.getTracks().forEach((t) => t.stop()); // cancelado enquanto pedia permissão
      fluxo = novo;
      const { default: QrScanner } = await import("./vendor/qr-scanner.min.js");
      if (minha !== tentativa) return;
      video.srcObject = fluxo;
      scanner = new QrScanner(video, (r) => aoLer(r.data), { returnDetailedScanResult: true, calculateScanRegion: regiaoDeLeitura });
      await scanner.start();
      dizer("Centralize o QR Code dentro do quadrado.");
    } catch (e) {
      if (minha === tentativa) voltar(MENSAGENS_CAMERA[e?.name] ?? "Não foi possível abrir a câmera. Tente novamente.");
    }
  }

  async function aoLer(texto) {
    const agora = performance.now();
    if (ocupado || (texto === ultima.texto && agora - ultima.quando < 3000)) return;
    ultima = { texto, quando: agora };
    ocupado = true;
    dizer("Verificando o QR Code.");
    const destino = `/smartmenu/${codigo}`;
    try {
      const resposta = await fetch(`/smartmenu/api/reabrir?mesa=${codigo}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leitura: texto }),
      });
      if (resposta.ok) {
        desligarCamera();
        dizer("Mesa liberada. Nova sessão iniciada.", "sucesso");
        setTimeout(() => location.replace(destino), 1100);
        return;
      }
      const { erro: motivo } = await resposta.json().catch(() => ({}));
      if (motivo === "sessao-ativa") return location.replace(destino);
      dizer({
        "outra-mesa": "Este QR Code é de outra mesa. Aponte para o QR Code da sua mesa.",
        "qr-desconhecido": "Este QR Code não é do SmartTable. Procure o QR Code da sua mesa.",
      }[motivo] ?? "Não foi possível verificar agora. Tente novamente.", "falha");
    } catch {
      dizer("Sem conexão. Confira a internet e aponte a câmera novamente.", "falha");
    }
    ocupado = false;
  }

  document.querySelector('[data-acao="escanear"]').addEventListener("click", abrir);
  document.querySelector('[data-acao="cancelar"]').addEventListener("click", () => voltar());
}
