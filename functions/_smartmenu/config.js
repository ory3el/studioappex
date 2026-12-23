// Configuração geral do SmartTable Mini. Dados fictícios: troque pelos do restaurante.
export const CONFIG = {
  // Endereço público definitivo. É o que vai dentro dos QR Codes e o único aceito pelo leitor.
  origemPublica: "https://studioappex.pages.dev",
  base: "/smartmenu",
  duracaoSessaoMs: 30 * 60 * 1000,
  fusoHorario: "America/Sao_Paulo",
  restaurante: {
    nome: "Jabuticaba",
    descricao: "Cozinha brasileira de estação",
    endereco: "Rua das Jabuticabeiras, 123, Centro (endereço fictício)",
    pagamentos: ["Pix", "Cartão de crédito", "Cartão de débito", "Dinheiro"],
    wifi: { rede: "Jabuticaba-Clientes", senha: "peça ao garçom" },
    // 0 = domingo. null = fechado. Horários no fuso acima, sem virar a meia-noite.
    horarios: [
      ["11:30", "23:00"], null, ["11:30", "23:00"], ["11:30", "23:00"],
      ["11:30", "23:00"], ["11:30", "23:30"], ["11:30", "23:30"],
    ],
  },
};

export const urlDaMesa = (codigo) => `${CONFIG.origemPublica}${CONFIG.base}/${codigo}`;

/** Situação do restaurante no instante `agora`. */
export function situacao(agora = Date.now()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: CONFIG.fusoHorario, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(agora)).map((p) => [p.type, p.value]),
  );
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(partes.weekday);
  const hora = `${partes.hour}:${partes.minute}`;
  const turno = CONFIG.restaurante.horarios[dia];
  const aberto = Boolean(turno && hora >= turno[0] && hora < turno[1]);
  return { aberto, texto: aberto ? `Aberto até ${turno[1]}` : "Fechado agora" };
}
