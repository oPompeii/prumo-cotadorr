# Como cotar no Prumo

Do cliente à proposta em quatro passos. Entre em https://prumo-cotador.vercel.app com o e-mail e a senha que você recebeu.

![Tela de entrada](img/login.png)

## 1. Cadastre o cliente e o veículo

Abra **Nova negociação** e preencha:

1. Nome e celular do cliente.
2. Tipo, marca e modelo do veículo. Escolha da lista, que vem da tabela FIPE.
3. **Ano e combustível na FIPE**: preenche o ano e o valor sozinho.
4. O estado onde o veículo circula. É ele que define a tabela de preços.

Clique em **Salvar e cotar**. Se a FIPE estiver fora do ar, digite o ano e o valor à mão.

![Nova negociação preenchida](img/nova-negociacao.png)

## 2. Compare e ajuste os planos

Os planos disponíveis aparecem lado a lado, já com preço.

- **Escolher** destaca o plano na proposta. Sem escolha, o cliente recebe todos para comparar.
- **Adicionais** somam na mensalidade na hora.
- **Adesão combinada** troca a adesão da tabela pelo valor que você acertou.
- **Cupom** de 5%, 10% ou 15% desconta só da mensalidade.

Quando estiver certo, clique em **Gerar cotação**.

![Planos, adicionais e cupom](img/cotador.png)

> **Apareceu que o veículo está fora da tabela?** A tela mostra o motivo. Confira os dados em **Corrigir os dados**. Se estiverem certos, **Registrar sem planos** guarda o motivo no histórico.

## 3. Envie a proposta

A cotação ganha um número e vale por 7 dias. Em **Cotações geradas**, clique em **Enviar pelo WhatsApp**: a conversa abre com a mensagem e o link prontos. **Copiar link** serve para mandar por outro lugar.

![Cotação gerada, pronta para enviar](img/negociacao.png)

O cliente abre sem login, no celular ou no computador, e pode imprimir ou salvar em PDF.

<img src="img/proposta-celular.png" alt="Proposta aberta no celular" width="300">

Uma cotação gerada não muda. Para alterar algo, gere outra na mesma tela.

## 4. Acompanhe no funil

A negociação anda sozinha: gerar a cotação leva para **Cotação**, e enviar pelo WhatsApp leva para **Em negociação**. Para **Venda** ou **Perdida**, arraste o cartão ou mude a etapa nele. Na perda, dá para anotar o motivo.

![Funil de negociações](img/funil.png)

O histórico fica em **Cotações**, com filtros.

## Para o administrador

Em **Configuração** você muda regionais, bases, serviços, adicionais, planos, tabelas de preços e usuários. O que mudar vale para as próximas cotações; as já geradas continuam iguais.

Para um reajuste, use **Tabelas de preços > Nova tabela**: ela copia as faixas de uma tabela existente, e você define a data em que passa a valer.

![Edição das faixas de preço](img/configuracao-faixas.png)
