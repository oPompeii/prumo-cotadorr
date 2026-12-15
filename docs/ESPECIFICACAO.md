# Especificação do Prumo

Sistema que emite uma negociação de proteção veicular: cliente + veículo + cotação + proposta, numa etapa do funil. As regras de cálculo (R1 a R26) estão em [playbook.md](playbook.md) e os dados em [dados.json](dados.json). Este documento registra só o que decidimos.

## Arquitetura

- **Next.js 16** (App Router, server actions, `proxy.ts`) e **Supabase** (Postgres, Auth, RLS).
- O **motor** (`lib/cotacao/motor.ts`) é uma função pura: recebe a entrada e uma `FonteDeDados`. Não conhece banco, tela nem relógio. Dinheiro sempre em centavos inteiros.
- Duas fontes: `fonte-json.ts` (testes) e `fonte-supabase.ts` (app). Os mesmos casos rodam nas duas.
- Toda conta acontece no servidor. O navegador envia escolhas (plano, adicionais, cupom, adesão), nunca preços.

## Modelo de dados

| Grupo | Tabelas |
|---|---|
| Configuração | `regionais`, `bases`, `bases_regionais`, `categorias`, `servicos`, `adicionais`, `adicionais_conflitos`, `planos`, `planos_regionais`, `planos_composicao`, `planos_adicionais`, `tabelas`, `faixas`, `faixas_mensalidades` |
| Veículos (só importados) | `veiculos_marcas`: uma linha por lista, categoria e marca |
| Operação | `perfis`, `negociacoes`, `cotacoes`, `propostas_envios` |
| Conferência | `casos_conferencia`: os casos do `dados.json`, para rodar contra as tabelas vivas |

- `cotacoes` só aceita inclusão. Um gatilho bloqueia UPDATE e DELETE, e outro carimba no retrato o número, a data, a validade e quem cotou.
- `propostas_envios` existe porque a cotação não pode ser alterada: o envio é um fato à parte.
- O teto da categoria não é gravado: é o maior `fipe_ate_centavos` das faixas dela.

## Telas

| Tela | Quem usa |
|---|---|
| Início: números do dia e o que precisa de atenção | todos |
| Funil, nova negociação, detalhe (cotar, ajustar, gerar) | vendedor vê as suas, administrador vê todas |
| Cotações: histórico com filtros | idem |
| Configuração: regionais, bases, serviços, adicionais, planos, tabelas, usuários, conferência | administrador |
| `/p/[token]`: proposta pública | cliente, sem login |

## Decisões onde o playbook deixa em aberto

1. **Ordem dos erros.** Entrada inválida, base, regional, base sem a regional, tabela vigente, categoria, ano, teto, faixa, planos, plano escolhido, adicionais conflitantes. Devolve o primeiro que ocorrer.
2. **Cupom 0.** A R22 só aceita 5, 10 ou 15, então `0` é `entrada_invalida`. "Sem cupom" é campo vazio.
3. **Valor num buraco entre faixas.** Não ocorre nos dados atuais, mas pode surgir numa edição. Abaixo do teto e sem faixa: `sem_faixa`.
4. **Conflito de adicionais** vale nos dois sentidos, mesmo se cadastrado em um só, e só entre adicionais oferecidos no plano (os outros são ignorados pela R19).
5. **Cotação fora da tabela** também ganha número e link. O link explica o motivo ao cliente, sem preço.
6. **Data da cotação** é sempre hoje no fuso de São Paulo. Datas passadas (caso P08) rodam na tela de Conferência.
7. **Preço do adicional.** O que vale é o da composição do plano na regional (R19). O preço do cadastro é o padrão; ao alterá-lo, o administrador escolhe se replica nos planos.
8. **Funil.** Gerar cotação leva "Novo lead" a "Cotação"; enviar a proposta leva "Cotação" a "Em negociação". O vendedor pode mover livremente.

## Segurança

- RLS em todas as tabelas. Configuração: leitura para usuário ativo, escrita só do administrador.
- Perfil desativado perde acesso no banco na hora, mesmo com sessão aberta.
- Cada server action confere sessão e papel e valida a entrada com zod, sem depender do `proxy.ts`.
- A proposta pública sai de uma função `SECURITY DEFINER` que exige o token e devolve um único retrato.
- `service_role` só no servidor, só para o administrador gerir usuários.
- Não há upload de arquivo em nenhuma tela.

## Marca

Prumo é o instrumento que mostra a vertical exata: um peso preso a um fio. O símbolo do fio e do peso aparece no menu, no ícone do site e no login, onde balança uma vez e assenta. O logo completo, com o escudo e o carro, aparece no login e na proposta.

- Cores: cobalto `#1D3FA8` para ações, noite `#0F1A38`, latão `#D59B1A` só para foco, destaque e "Gerar cotação". Os valores ficam em `app/globals.css`.
- Etapas e situações sempre com texto e símbolo, nunca só cor.
- Tipografia: Archivo (licença OFL), uma família só, variando largura e peso; números tabulares.
- Animação: o prumo no login, a entrada dos números no Início e o título da proposta. Nas telas de trabalho, só resposta a ações. Com movimento reduzido no aparelho, nada anima.
