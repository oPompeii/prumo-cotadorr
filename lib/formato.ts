const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function emReais(centavos: number): string {
  // Espaço comum no lugar do inseparável, para o texto copiar e buscar bem.
  return moeda.format(centavos / 100).replace(/ /g, " ");
}

/** Centavos para o campo de digitação: 24999 vira "249,99". */
export function paraCampo(centavos: number | null | undefined): string {
  if (centavos == null) return "";
  return (centavos / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
}

/** "R$ 1.234,56", "1234,5" ou "1234" em centavos. Devolve null se não for um valor. */
export function lerReais(texto: string): number | null {
  const limpo = texto.replace(/[R$\s ]/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, centavos = ""] = limpo.replace(/\./g, "").split(",");
  return Number(inteiro) * 100 + Number(centavos.padEnd(2, "0"));
}

/** AAAA-MM-DD para dd/mm/aaaa, sem passar por fuso. */
export function dataCurta(data: string): string {
  const [ano, mes, dia] = data.slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

const FUSO = "America/Sao_Paulo";

export function dataHora(instante: string): string {
  return new Date(instante)
    .toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" })
    .replace(",", " às");
}

/** Dia de hoje em São Paulo, em AAAA-MM-DD. */
export function hoje(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: FUSO });
}

export function numeroDaProposta(numero: number): string {
  return String(numero).padStart(6, "0");
}

export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, "");
}

export function celular(digitos: string): string {
  const partes = somenteDigitos(digitos).match(/^(\d{2})(\d{4,5})(\d{4})$/);
  return partes ? `(${partes[1]}) ${partes[2]}-${partes[3]}` : digitos;
}

/** Link do WhatsApp. Sem número, a pessoa escolhe o contato no aparelho. */
export function linkWhatsapp(texto: string, numero?: string): string {
  const digitos = somenteDigitos(numero ?? "");
  return `https://wa.me/${digitos ? `55${digitos}` : ""}?text=${encodeURIComponent(texto)}`;
}

/** "Plano Família +" vira "plano-familia". */
export function apelido(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
