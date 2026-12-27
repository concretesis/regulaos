# Lista do radar: como responder um pedido

O site promete o que está em `src/components/RadarUnlock.astro`: um arquivo CSV com as empresas da lista principal do mês da base, ou dos últimos 24 meses se a pessoa pedir, filtrado por segmento e estado, enviado à mão em até **2 dias úteis**. Se mudar o prazo, o formato ou os campos, mude também o texto do site.

Tudo sai dos dados já coletados, sem nova coleta da Receita ou do BCB.

## Onde o pedido chega

Em contato@concretesis.dev, com o assunto `RegulaOS — lista do radar de dezembro/2026`. Quando o pedido vem da página de um segmento, o nome do segmento aparece entre parênteses no fim do assunto. O corpo já traz os campos para a pessoa preencher (nome, empresa ou escritório, segmentos, estados, período e se quer aviso da próxima lista) e a página de origem.

Os pedidos de alerta de normas chegam com outro assunto, `RegulaOS — interesse em alertas de normas`. Esses alertas não existem: o pedido só registra interesse e não pede resposta com lista.

## Antes do primeiro pedido (uma vez)

1. Crie uma senha longa no gerenciador de senhas, com 16 caracteres ou mais.
2. No GitHub, abra `concretesis/regulaos` > Settings > Secrets and variables > Actions e crie o segredo `RADAR_EXPORT_KEY` com essa senha.
3. A partir da execução seguinte, a rotina diária guarda uma cópia cifrada da base do radar, `radar-cofre`, como arquivo da execução. Ela fica 7 dias no GitHub e é refeita todo dia.

A senha fica só no gerenciador e no segredo do GitHub. Nunca a escreva em código, commit, chat ou e-mail. O arquivo é público, porque o repositório é público, mas sem a senha não abre.

## Passo a passo

Use uma pasta fora do repositório, por exemplo `~/regulaos-pedidos/`. Rode os comandos na pasta do projeto.

1. **Baixe a cópia cifrada** da última execução que deu certo:

   ```bash
   RUN=$(gh run list --repo concretesis/regulaos --workflow publish.yml --status success --limit 1 --json databaseId --jq '.[0].databaseId')
   gh run download "$RUN" --repo concretesis/regulaos --name radar-cofre --dir ~/regulaos-pedidos/
   ```

2. **Baixe a lista do BCB do dia**, que o site publica:

   ```bash
   curl -fsSL https://regulaos.concretesis.dev/data/instituicoes.json -o ~/regulaos-pedidos/instituicoes.json
   ```

3. **Digite a senha** sem que ela apareça na tela nem no histórico:

   ```bash
   read -rs RADAR_EXPORT_KEY && export RADAR_EXPORT_KEY
   ```

4. **Gere o CSV** com os filtros do pedido:

   ```bash
   npm run radar:list -- --cofre ~/regulaos-pedidos/radar.json.cofre \
     --instituicoes ~/regulaos-pedidos/instituicoes.json \
     --segmento consorcios --uf SP,RJ \
     --saida ~/regulaos-pedidos/lista-do-radar-dezembro-2026.csv
   ```

   - `--mes`: `AAAA-MM`, ou `todos` para os 24 meses. Sem ele, sai o mês da base.
   - `--segmento`: um ou mais, separados por vírgula: `bancos`, `cooperativas-de-credito`, `agencias-de-fomento`, `credito-imobiliario`, `financeiras`, `microcredito`, `arrendamento-mercantil`, `consorcios` e `corretoras-e-distribuidoras`. Sem ele, saem todos.
   - `--uf`: siglas separadas por vírgula, com `EX` para o exterior. Sem ele, saem todos os estados.

   O comando mostra só quantas empresas gravou e as datas da base e da coleta do BCB. Nenhum nome aparece no terminal.

5. **Confira antes de enviar:**
   - o cabeçalho tem estas 17 colunas, nesta ordem: Razão social, CNPJ, CNAE principal, Atividade, Segmento, Aberta em, Município, UF, Capital social (R$), Porte, Natureza jurídica, Sócios pessoa jurídica, Sócios pessoa física (número), Sinal, Situação no BCB, Base da Receita, Coleta do BCB;
   - não há coluna de endereço, telefone, e-mail, CPF ou nome de sócio pessoa física. Sócio pessoa física aparece só como número. A coleta nunca guarda esses dados, mas confira mesmo assim;
   - o período, os segmentos e os estados são os do pedido;
   - a Situação no BCB diz exatamente "sem autorização encontrada na coleta de [data]". Nada no e-mail pode dizer ou sugerir que a empresa precisa de autorização ou opera sem ela;
   - o arquivo abre no Excel ou no Google Planilhas com os acentos certos.

6. **Responda** com o modelo abaixo e anexe o CSV.

7. **Limpe** a pasta e a senha:

   ```bash
   rm ~/regulaos-pedidos/radar.json.cofre ~/regulaos-pedidos/*.csv
   unset RADAR_EXPORT_KEY
   ```

   Se a pessoa pediu aviso da próxima lista, anote o e-mail fora do repositório. E-mails de interessados nunca vão para o Git.

## Modelo de resposta

> Assunto: Re: RegulaOS — lista do radar de dezembro/2026
>
> Olá,
>
> Segue em anexo a lista do radar em CSV: [N] empresas abertas em [período], dos segmentos [segmentos] e dos estados [UFs], da lista principal (atividade principal em um dos 22 CNAEs de instituição que funciona com autorização do BCB).
>
> O arquivo usa a base da Receita publicada em [data da base] e a lista de instituições do BCB coletada em [data da coleta]. "Sem autorização encontrada na coleta de [data]" quer dizer só que o CNPJ não estava na lista do BCB naquele dia. A empresa pode estar em processo de autorização, ter outra atividade ou outro registro. A coluna "Sinal" mostra se a empresa tem capital zero, sede no exterior, natureza de consórcio ou de empresa estrangeira, ou nome com números no lugar de letras ("fraco"). É só uma ordem para quem prospecta.
>
> Os dados vêm da Receita Federal e do Banco Central, sem parecer jurídico ou contábil. O RegulaOS não tem vínculo com o BCB, o CMN ou a CVM.
>
> [Se a pessoa pediu aviso:] Aviso você quando sair a lista do mês seguinte. Se não quiser mais, é só responder este e-mail.
>
> RegulaOS — Concretesis

## Quando algo falha

- **Não há `radar-cofre` na execução:** veja o aviso "Segredo RADAR_EXPORT_KEY não definido" no resumo da execução em Actions, ou o passo "Seal radar base for list requests" com erro. Crie ou corrija o segredo e rode a rotina à mão em Actions > Collect and publish > Run workflow.
- **"Senha errada ou arquivo alterado":** confira a senha no gerenciador. Se ela mudou, o cofre só abre com a senha antiga; espere a execução seguinte, que já usa a nova.
- **O prazo de 2 dias úteis vai vencer:** responda antes, dizendo quando a lista sai.
