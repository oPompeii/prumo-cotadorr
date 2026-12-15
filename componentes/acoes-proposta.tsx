"use client";

import { registrarEnvio } from "@/app/(painel)/negociacoes/acoes";
import { linkWhatsapp } from "@/lib/formato";
import { useAcao, useAviso } from "./ui/avisos";
import { Botao, estiloBotao } from "./ui/botao";

/** Abrir, copiar o link e enviar uma proposta pelo WhatsApp do cliente. */
export function AcoesProposta({
  numero,
  link,
  celular,
  clienteNome,
  vencida = false,
}: {
  numero: number;
  link: string;
  celular: string;
  clienteNome: string;
  vencida?: boolean;
}) {
  const avisar = useAviso();
  const { executar } = useAcao();
  const primeiroNome = clienteNome.trim().split(/\s+/)[0];

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      avisar("Link copiado.");
    } catch {
      avisar(`O navegador não deixou copiar. O link é ${link}`, true);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <a href={link} target="_blank" rel="noopener" className={estiloBotao("sutil", true)}>
        Abrir
      </a>
      <Botao variante="secundario" pequeno onClick={copiar}>
        Copiar link
      </Botao>
      {!vencida && (
        <a
          href={linkWhatsapp(
            `Olá, ${primeiroNome}! Aqui está a sua proposta da Prumo Proteção Veicular: ${link}`,
            celular,
          )}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => executar(() => registrarEnvio(numero))}
          className={estiloBotao("primario", true)}
        >
          Enviar pelo WhatsApp
        </a>
      )}
    </div>
  );
}
