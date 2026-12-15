# Observações da entrega

## Decisões

- **Toda conta é feita no servidor.** O navegador envia plano, adicionais, cupom e adesão, nunca preços.
- **O motor não conhece banco nem tela.** As mesmas regras rodam com o `dados.json`, nos testes, e com o Supabase, no app.
- **A cotação gerada é um retrato.** O banco bloqueia alteração e exclusão, e uma mudança de preço não afeta propostas antigas.
- **Cupom zero é entrada inválida.** A regra só aceita 5%, 10% ou 15%. Sem cupom é campo vazio.
- **Veículo fora da tabela também ganha número e link**, com o motivo e sem preço.
- **A cotação usa sempre a data de hoje em São Paulo.** Datas passadas rodam em Configuração > Conferência.
- **O funil anda sozinho** ao gerar e ao enviar. O vendedor ainda pode mover o cartão como quiser.
- **A FIPE tem plano B.** Se a consulta falhar, o app sugere os veículos da lista importada e aceita digitação.

As demais estão em [ESPECIFICACAO.md](ESPECIFICACAO.md).

## O que ficou de fora

- **Recuperar senha por e-mail.** O administrador troca a senha na tela de usuários.
- **Editar a lista de veículos.** Ela é importada pela carga.
- **Aceite da proposta pelo cliente.** Ele responde ao vendedor pelo WhatsApp.
- **Confirmação de envio.** O app registra o clique em "Enviar pelo WhatsApp", mas não sabe se a mensagem saiu.

## Limitação conhecida

As permissões do banco deixam um vendedor logado incluir cotações nas próprias negociações. Pela tela, o conteúdo é sempre recalculado no servidor. Alguém com conhecimento técnico, usando o próprio acesso direto na API do Supabase, poderia gravar uma cotação com valores que o motor não calculou. Ele não alcança dados de outros vendedores nem altera cotações existentes. O próximo passo seria gravar a cotação só pelo servidor.
