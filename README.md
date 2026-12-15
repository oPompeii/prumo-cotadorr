# Prumo Cotador

Sistema de cotação de proteção veicular. O vendedor cadastra o cliente e o veículo, compara os planos com as tabelas de preço vigentes, gera uma proposta com link público e acompanha a negociação no funil.

- **App:** https://prumo-cotador.vercel.app
- **Como cotar:** [docs/MANUAL.md](docs/MANUAL.md)
- **Decisões e o que ficou de fora:** [docs/OBSERVACOES.md](docs/OBSERVACOES.md)
- **Especificação:** [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md)

Feito com Next.js 16, React 19, TypeScript, Tailwind CSS 4 e Supabase (Postgres, login e RLS).

## Como rodar

Você precisa do Node.js 22 ou mais novo e de um projeto no [Supabase](https://supabase.com).

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env.local` e preencha:

   | Variável | Onde achar no Supabase | Uso |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project Settings, API | endereço do projeto |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | API Keys, `anon` ou `publishable` | chave pública, sujeita à RLS |
   | `SUPABASE_SERVICE_ROLE_KEY` | API Keys, `service_role` ou `secret` | **secreta**: só no servidor e nos scripts |

   O `.env.local` fica fora do Git.

3. Crie as tabelas, num projeto vazio:

   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJETO
   npx supabase db push --remote
   ```

4. Carregue os dados do `docs/dados.json` e crie os usuários de teste:

   ```bash
   npm run banco:carga
   npm run banco:usuarios
   ```

   O segundo comando mostra as senhas **uma única vez** no terminal. Para escolher as suas, defina `SENHA_ADMIN_TESTE` e `SENHA_VENDEDOR_TESTE` antes.

5. Abra o app em http://localhost:3000:

   ```bash
   npm run dev
   ```

Rodar a carga de novo devolve os itens originais ao que está no `dados.json`. Edições feitas neles pela tela são desfeitas.

## Testes

```bash
npm test
```

| Arquivo | O que confere |
|---|---|
| `testes/motor.test.ts` | as regras de cálculo e os 10 casos de conferência |
| `testes/banco.test.ts` | migrações, permissões e carga, num Postgres em memória |
| `testes/integracao.test.ts` | os 10 casos lendo as tabelas do Supabase; pulado sem `.env.local` |

Os casos também rodam no app, em **Configuração > Conferência**. Se um preço for alterado pela tela, é esperado que algum caso deixe de bater.

Antes de publicar: `npm run lint` e `npm run build`.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `app/` | telas e server actions |
| `componentes/` | interface, marca e animações |
| `lib/cotacao/` | motor de cotação, sem dependência de banco nem de tela |
| `lib/` | sessão, acesso ao Supabase, FIPE e formatação |
| `supabase/migrations/` | tabelas, permissões e funções do banco |
| `scripts/` | carga dos dados e usuários de teste |
| `testes/` | testes automáticos |

## Segurança

- Sem login, só abrem a tela de entrada e o link de uma proposta.
- A Configuração é só do administrador. Isso é conferido na página, em cada ação e no banco (RLS), não apenas no menu.
- O vendedor vê as próprias negociações e cotações. O administrador vê todas.
- O navegador envia escolhas, nunca preços: toda conta é feita no servidor.

## Publicação

Na Vercel, importe o repositório e cadastre as três variáveis em Settings, Environment Variables. O `vercel.json` mantém as funções em São Paulo, perto do banco.
