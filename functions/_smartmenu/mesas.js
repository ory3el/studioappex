// Cadastro das mesas (demonstração). Fica só no servidor: a lista de códigos nunca vai para o navegador do cliente.
// Para criar um código novo:  cd smartmenu-tools && node gerar-qrcodes.mjs --novo-codigo
export const MESAS = Object.freeze({
  k2x0vdm: { numero: "01" },
  k9x3p7a: { numero: "02" },
  m2q8v5n: { numero: "03" },
  hz4w02m: { numero: "08" },
});

export const FORMATO_CODIGO = /^[a-z0-9]{7}$/;

export function buscarMesa(codigo) {
  if (!FORMATO_CODIGO.test(codigo ?? "") || !Object.hasOwn(MESAS, codigo)) return null;
  return { codigo, ...MESAS[codigo] };
}
