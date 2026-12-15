"use client";

import { CampoSelecao, CampoTexto, Marcador } from "@/componentes/ui/campo";
import { celular } from "@/lib/formato";
import type { Perfil } from "@/lib/sessao";
import { EditorEmDialogo } from "../comuns";
import type { Opcao } from "../editores";
import { atualizarUsuario, criarUsuario, trocarSenha } from "./acoes";

function CampoSenha({ erro }: { erro?: string }) {
  return (
    <CampoTexto
      rotulo="Senha"
      name="senha"
      type="text"
      autoComplete="off"
      minLength={8}
      maxLength={72}
      required
      dica="Pelo menos 8 caracteres. Passe para a pessoa por um canal seguro."
      erro={erro}
    />
  );
}

export function EditorUsuario({
  item,
  bases,
  euMesmo = false,
}: {
  item?: Perfil;
  bases: Opcao[];
  euMesmo?: boolean;
}) {
  return (
    <EditorEmDialogo
      botao={item ? "Editar" : "Novo usuário"}
      titulo={item ? `Editar ${item.nome}` : "Novo usuário"}
      novo={!item}
      salvar={(f) => {
        const dados = Object.fromEntries(f);
        return item
          ? atualizarUsuario({
              ...dados,
              // Campo desabilitado não vai no formulário: vale o que já era.
              papel: dados.papel ?? item.papel,
              user_id: item.user_id,
              ativo: euMesmo || f.has("ativo"),
            })
          : criarUsuario(dados);
      }}
    >
      {(campos) => (
        <>
          <CampoTexto
            rotulo="Nome"
            name="nome"
            required
            defaultValue={item?.nome}
            erro={campos.nome}
          />
          {!item && (
            <>
              <CampoTexto
                rotulo="E-mail de acesso"
                name="email"
                type="email"
                autoComplete="off"
                required
                erro={campos.email}
              />
              <CampoSenha erro={campos.senha} />
            </>
          )}
          <CampoTexto
            rotulo="WhatsApp com DDD"
            name="whatsapp"
            type="tel"
            required
            defaultValue={item && celular(item.whatsapp)}
            erro={campos.whatsapp}
          />
          <CampoSelecao
            rotulo="Papel"
            name="papel"
            defaultValue={item?.papel ?? "vendedor"}
            disabled={euMesmo}
            dica={euMesmo ? "Outro administrador precisa mudar o seu papel." : undefined}
          >
            <option value="vendedor">Vendedor: cota e vê as próprias negociações</option>
            <option value="admin">Administrador: vê tudo e configura</option>
          </CampoSelecao>
          <CampoSelecao
            rotulo="Base"
            name="base"
            required
            defaultValue={item?.base ?? ""}
            erro={campos.base}
          >
            <option value="">Escolha a base</option>
            {bases.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </CampoSelecao>
          {item && !euMesmo && (
            <Marcador name="ativo" defaultChecked={item.ativo} rotulo="Pode entrar no sistema" />
          )}
        </>
      )}
    </EditorEmDialogo>
  );
}

export function TrocarSenha({ usuario, nome }: { usuario: string; nome: string }) {
  return (
    <EditorEmDialogo
      botao="Trocar senha"
      titulo={`Nova senha de ${nome}`}
      salvar={(f) => trocarSenha({ user_id: usuario, senha: f.get("senha") })}
    >
      {(campos) => <CampoSenha erro={campos.senha} />}
    </EditorEmDialogo>
  );
}
