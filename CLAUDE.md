# RegulaOS (CS—012)

Regras comuns do estúdio: `../../CLAUDE.md` e `../../standards/DEVELOPMENT.md`.

Portal público de inteligência regulatória do mercado financeiro brasileiro. Esta primeira versão serve para descobrir se há interessados antes de construir um SaaS.

- **Público provável (não validado):** consultorias regulatórias, escritórios de advocacia financeira, gestoras e estruturadores de fintechs e fundos.
- **O que resolve:** reúne em um lugar as normas recentes do BCB, do CMN e da CVM e o panorama das instituições em funcionamento, sempre com fonte, data da coleta e link oficial.
- **Relação com o estúdio:** projeto de dados públicos, como o POA Legal: coleta automática, site estático e transparência sobre a origem e a data dos dados.

Projeto novo, feito do zero. Não procure nem reaproveite código, banco ou textos de versões anteriores.

## Escopo da primeira versão

Decidido: resumo = ementa oficial, sem IA. Janela de 90 dias. Tipos: Resolução CMN, Resolução BCB, Instrução Normativa BCB e Resolução CVM. Comunicados do BCB ficam fora, porque alguns trazem dados pessoais. Panorama: só contagens por tipo e por estado, com dados do BCB; sem lista de nomes. No site, normas canceladas aparecem com a etiqueta "Cancelada", e ementas com mais de 240 caracteres são cortadas com "ver mais".

- Normas recentes do BCB, do CMN e da CVM: número, data, resumo curto e link para o texto oficial.
- Panorama das instituições em funcionamento, por tipo e por estado.
- Convite para escrever a contato@concretesis.dev, com um assunto diferente por botão.

Site com uma página por norma, páginas por órgão (`/bcb/`, `/cmn/`, `/cvm/`), por tema e arquivo por mês, além de `robots.txt`, `sitemap.xml` e `llms.txt` (decidido em 25/12/2026). O convite para receber normas por e-mail fica logo abaixo da tabela e é um link de e-mail: não há envio automático.

### Radar de novas empresas (aprovado em 26/12/2026)

Cruza as instituições autorizadas pelo BCB com empresas recém-abertas na base pública do CNPJ da Receita Federal. Público: consultorias e escritórios que prospectam instituições novas. Ordem: 1) teste da base da Receita, sem código de coleta, anotado em `docs/fontes.md`; 2) quem administra o projeto revisa a lista de CNAEs e o desenho das fichas; 3) só então a coleta, as páginas, o sitemap e o `llms.txt`.

- **Fichas:** razão social, CNPJ, CNAEs, data de abertura, município e UF, capital social, situação cadastral e situação no BCB, cada bloco com fonte e data (e a competência da base da Receita). Sócio pessoa jurídica pode aparecer; sócio pessoa física entra só como número ("2 sócios pessoa física"), nunca nome nem CPF. Sem endereço completo, telefone ou e-mail.
- **Lista principal:** só CNAEs cuja atividade exige autorização do BCB. A lista de CNAEs fica num arquivo legível, com o nome oficial ao lado do código, e quem administra o projeto a revisa antes de virar código. Rótulo exatamente "sem autorização encontrada na coleta de [data]". Não dizer nem sugerir que a empresa precisa de autorização ou de estruturação.
- **Instituições:** a coleta passa a guardar a lista de CNPJs das instituições em funcionamento (CNPJ de empresa, sem dado pessoal), para o cruzamento. O panorama continua só com contagens.
- **O que fica aberto (decidido em 27/12/2026):** pelo nome, só as 30 últimas empresas da lista principal abertas no mês anterior ao da base da Receita, cada uma com ficha. Do mês da base, só números (total, por segmento e por estado). Segmentos e arquivo mostram contagens. A lista completa é pedida por e-mail no botão "Pedir a lista de [mês]", um link de e-mail como os outros. O `radar.json` com a base inteira não é publicado no site. Sem Worker nem serviço de e-mail por enquanto.
- **Sinal forte e fraco (27/12/2026):** as listas nomeadas põem primeiro as empresas de sinal forte e deixam as de sinal fraco (capital zero, exterior, natureza estrangeira ou de consórcio, nome de consórcio de obra ou SPE, nome com números no lugar de letras) atrás de "Ver todas". Ninguém sai da lista e nenhum total muda. A ficha não mostra a classificação. Critérios em `docs/fontes.md`.
- **Convites por e-mail (27/12/2026):** a lista do radar existe e vai à mão, em CSV, em até 2 dias úteis, pelo roteiro de `docs/lista-do-radar.md`. Alertas de normas não existem: o botão só registra interesse. Os textos não prometem prazo, formato ou automação além disso.

Fora do escopo: login, cadastro, cobrança, planos e preços, chat com IA, watchlists, dossiês e white-label. Não crie tabelas, telas ou código "para o futuro".

## Arquitetura

- Site estático gerado por uma coleta diária, sem banco de dados.
- Coleta e site em TypeScript (strict); site em Astro; testes em Vitest.
- A coleta grava arquivos JSON; o Astro gera as páginas a partir deles.
- Agendamento diário no GitHub Actions; publicação no Cloudflare Pages.
- Sem banco: o site publicado guarda os dados da última coleta boa. A coleta seguinte lê esses arquivos para manter os dados quando uma fonte falhar.
- Arquivo permanente: `normas.json` guarda todas as normas já coletadas, e a página de uma norma nunca sai do ar. A home mostra só os últimos 90 dias. A coleta volta até a norma mais antiga do arquivo para reler a situação de todas, todo dia. Cada norma registra `updatedAt` (dia da última mudança de algum campo publicado, usado no `lastmod` do sitemap) e `checkedAt` (última leitura bem-sucedida na fonte, mostrada como "situação conferida em").
- Repositório: GitHub `concretesis/regulaos`, como o POA Legal. Não coloque nome pessoal nem conta pessoal no repositório, no site ou nos commits públicos.
- Endereço: `https://regulaos.concretesis.dev`.

## Comandos

```bash
npm install
npm run collect   # coleta e grava data/normas.json e data/instituicoes.json
npm run collect:radar   # confere a base da Receita e, se houver competência nova, baixa ~7,5 GB e grava data/radar.json
npm run radar:list -- --cofre <arquivo> --instituicoes <arquivo>   # gera o CSV de um pedido da lista (docs/lista-do-radar.md)
npm test          # testes (Vitest), só com arquivos de exemplo
npm run check     # tipos + testes; rode antes de cada commit
npm run dev       # site local em http://localhost:4321 (precisa dos arquivos de data/)
npm run build     # gera o site estático em dist/; falha se data/ faltar ou estiver inválido
npm run preview   # serve o dist/ gerado
```

Node 24 ou mais novo: o Node executa os arquivos `.ts` direto, sem etapa de build. Nos imports, use a extensão `.ts`.

## Estrutura

- `src/collect/bcb.ts`: normas do BCB e do CMN pela API de busca (ementa, situação e link).
- `src/collect/cvm.ts`: resoluções da CVM pela página de cada resolução, descendo a partir da mais recente.
- `src/collect/institutions.ts`: instituições em funcionamento pela Olinda do BCB. Lê só CNPJ, tipo e UF (nunca nome, endereço ou contato). Grava as contagens do panorama e, desde a versão 2 do arquivo, a lista de CNPJs com tipo, UF e o dia em que cada CNPJ apareceu (`firstSeen`); `firstListedAt` é o primeiro dia da lista, e o que já estava nela nesse dia não conta como entrada. Se um dos quatro conjuntos falhar, a coleta inteira falha, para nunca publicar contagem parcial.
- `src/collect/snapshot.ts`: junta as fontes no arquivo permanente, mantém a última coleta boa de uma fonte que falhou e registra a falha. Lê também o formato antigo (versão 1, só com a janela).
- Radar: `src/collect/radar-cnaes.ts` (os 22 CNAEs da lista principal, os 2 genéricos, a janela de 24 meses e as naturezas de empresário individual e MEI, que ficam fora), `receita-read.ts` (lê os zip da Receita com `node:zlib`: latin-1, `;`, aspas, caractere nulo descartado, CNPJ como texto), `receita-files.ts` (listagem por WebDAV e download de 3 em 3, com retomada e conferência de tamanho), `radar.ts` (filtra matriz ativa, junta empresa e sócios; sócio pessoa física vira só contagem) e `run-radar.ts` (roda todo dia, baixa só quando sai competência nova, apaga os arquivos baixados e nunca derruba a rotina).
- `src/site/radar.ts`: cruzamento no build. Lista principal = CNAE principal, aberta nos 24 meses antes da base e sem a raiz do CNPJ na lista do BCB, com o rótulo "sem autorização encontrada na coleta de [data]". Entradas no BCB = CNPJs com `firstSeen` depois de `firstListedAt`. Lista pública = as 30 últimas da lista principal abertas no mês anterior ao da base; do mês da base, só contagens. Ficha só para a lista pública e para as empresas (dos 22 CNAEs ou dos genéricos) que entram na lista do BCB. Empresa que sai da base da Receita ou da lista pública perde a ficha.
- `src/site/signal.ts`: sinal forte ou fraco de cada empresa, só para ordenar as listas (`SignalGroups.astro`). `src/site/radar-list.ts`: o CSV dos pedidos por e-mail, com os mesmos campos da ficha. `src/collect/radar-vault.ts`: cofre AES-256-GCM do `radar.json`; `run-radar-vault.ts` cifra na rotina e `run-radar-list.ts` abre o cofre e grava o CSV.
- `src/site/schedule.ts`: horário da coleta agendada. O cron é o mesmo de `publish.yml` (o teste confere), e todo texto com o horário sai daqui.
- `src/collect/run.ts`: executa a coleta e grava `data/normas.json` e `data/instituicoes.json`, que são gerados e ficam fora do Git. Quando uma fonte falha, mantém os dados da última coleta boa e registra a falha.
- `src/site/format.ts`: rótulos de situação, datas no fuso de Brasília, corte da ementa, avisos de falha e posições do mapa por estado.
- `src/site/data.ts`: lê `data/*.json` com as validações da coleta e interrompe a geração do site se algo faltar.
- `src/site/site.ts`: endereço público e URLs absolutas. `src/site/bodies.ts`: os três órgãos.
- `src/site/themes.ts`: regras dos temas, só com palavras da ementa, e o mínimo de normas para um tema ganhar página.
- `src/site/related.ts`: normas citadas na ementa (forma simples "Resolução BCB nº 15"), normas que citam esta e normas do mesmo órgão e tema.
- `src/site/listings.ts` e `src/site/routes.ts`: páginas por órgão e por mês, e a lista de todas as páginas para o sitemap e o `llms.txt`.
- `src/site/discovery.ts`: `robots.txt`, `sitemap.xml` e `llms.txt`. `src/site/structured.ts`: JSON-LD (WebSite, Organization, Dataset, Legislation e BreadcrumbList), sem declarar vigência.
- `src/site/contact.ts`: e-mail de contato e links com assunto próprio.
- `src/site/segments.ts`: segmentos citados na ementa (instituição de pagamento, consórcio etc.), com regra visível e mínimo de normas para virar filtro. Diz "a ementa cita", nunca "se aplica a você".
- `src/site/dashboard.ts`: números da home (normas por semana com o pico, barras por tema, destaque da semana). Critérios em `docs/visual.md`.
- `src/site/timeline.ts`: linha do tempo da norma, só com dados coletados (data, normas que a alteram ou citam pela ementa, conferência da situação).
- `src/site/glossary.ts` e `src/pages/glossario.astro`: glossário para leigos. Só termos que aparecem no site, cada um com a fonte oficial da definição; as etiquetas de situação e os temas precisam ter verbete (os testes conferem).
- `src/layouts/Base.astro`: cabeçalho, rodapé, canonical, Open Graph, Twitter Card e JSON-LD de todas as páginas.
- `src/pages/index.astro` e `src/components/`: a home em painéis (números da coleta, card do radar com o tamanho da lista, as aberturas por mês, as três primeiras da lista pública e o total do mês da base, alerta, gráficos em SVG gerados no build, destaque, normas em cartões com filtro por segmento, instituições, contato). A tabela completa fica em `/arquivo/` (`NormTable.astro`).
- `src/pages/normas/[id].astro`, `src/pages/[body].astro`, `src/pages/temas/` e `src/pages/arquivo/`: páginas por norma, por órgão, por tema e por mês.
- `src/pages/404.astro`: página 404 de verdade. Sem ela, o Cloudflare Pages devolve a home com código 200 para qualquer endereço.
- `src/pages/robots.txt.ts`, `sitemap.xml.ts` e `llms.txt.ts`: os arquivos de descoberta, gerados no build.
- `public/og.png`: imagem de compartilhamento (1200×630), gerada com o Chrome sem janela a partir das fontes e da paleta do tema. Refaça quando a paleta mudar.
- `src/pages/data/*.json.ts`: publica `normas.json` e `instituicoes.json` em `/data/`, para a coleta do dia seguinte partir da última coleta boa. O `radar.json` fica no cache do GitHub Actions, não no site.
- `src/pages/radar/`: página do radar, entradas no BCB, arquivo com a lista de CNAEs, uma página por segmento (contagens e as empresas da lista pública daquele segmento) e uma ficha por empresa da lista pública em `/radar/empresas/<cnpj>/`. O convite por e-mail fica em `src/components/RadarUnlock.astro`. Sem base da Receita, as páginas dizem isso e ficam fora do sitemap.
- `.github/workflows/publish.yml`: rotina diária de coleta e publicação.
- `src/styles/tokens.css`: único arquivo com as cores e as fontes do tema. Regras de uso em `docs/visual.md`; `test/contrast.test.ts` confere o contraste AA.
- `test/fixtures/`: respostas reais das fontes, gravadas em 24/12/2026. Os arquivos da Olinda são trechos, já sem campos de contato. As listagens da Receita (`receita-propfind-*.xml`, de 26/12/2026) têm só nomes, tamanhos e datas de arquivos. Os testes do radar usam zip fictícios montados por `test/helpers/zip.ts`.

## Publicação

- O GitHub Actions roda todo dia às 7h17 de Brasília (10h17 UTC). O minuto fica fora da hora cheia porque o GitHub atrasa as rotinas agendadas nesse horário: em 26/12/2026 a das 7h começou às 12h58. Também pode ser disparado à mão na aba Actions; as coletas manuais mostram o próprio horário. Para mudar o horário, troque o cron em `publish.yml` e em `src/site/schedule.ts`.
- Passos: `npm run check`, download de `/data/*.json` do site publicado, leitura do `radar.json` no cache do GitHub Actions, `npm run collect`, `npm run collect:radar`, `npm run build`, publicação no Cloudflare Pages com `wrangler pages deploy` e, por fim, a cópia cifrada do `radar.json` (`radar-cofre`, guardada 7 dias como arquivo da execução) para os pedidos da lista.
- O radar confere a Receita todo dia e só baixa quando aparece uma pasta de competência nova (uma vez por mês, cerca de 7,5 GB). Na primeira vez no GitHub, em 27/12/2026, a rotina levou 71 minutos, 57 deles no download. Por isso o limite da tarefa é de 180 minutos. Se o download ou a leitura falhar, o `radar.json` guarda a base anterior com o aviso de falha, e o resto do site é publicado normalmente. O `radar.json` é guardado no cache do GitHub Actions a cada mudança; se o cache sumir (7 dias sem uso), a rotina baixa a base da Receita de novo.
- Só um 404 de verdade faz a coleta começar do zero. Qualquer outra falha no download (site fora do ar, erro do servidor, resposta que não é JSON) faz a rotina parar sem publicar, para nunca apagar o arquivo de normas.
- O GitHub pausa rotinas agendadas de repositório público após 60 dias sem atividade. Para evitar isso, a tarefa `keepalive` da mesma rotina envia um commit vazio, em nome de `github-actions[bot]`, quando o último commit tem 50 dias ou mais. Só essa tarefa tem permissão de escrita; a de coleta e publicação continua só com leitura.
- As ações ficam presas a commits exatos, com a versão num comentário. Para atualizar, troque o hash e o comentário juntos.
- Configuração no GitHub (Settings > Secrets and variables > Actions), criada à mão por quem administra o repositório:
  - variáveis: `SITE_URL` (`https://regulaos.concretesis.dev`, sem barra no fim) e `CLOUDFLARE_PAGES_PROJECT` (nome do projeto no Pages);
  - segredos: `CLOUDFLARE_API_TOKEN` (só permissão de editar o Cloudflare Pages) e `CLOUDFLARE_ACCOUNT_ID`; e `RADAR_EXPORT_KEY` (senha do cofre do radar, 16 caracteres ou mais). Sem ela, a rotina publica normalmente e avisa que não guardou a cópia cifrada.
- Sem essas variáveis, a rotina para no primeiro passo e diz o que falta.

## Regras do projeto (não quebrar)

- Nunca mostrar norma revogada como vigente. Trechos riscados nos textos do BCB (`<s>`) e da CVM (`<w:strike/>`) são revogados: descarte-os antes de qualquer tratamento, com teste que falha se algum passar. Hoje a coleta usa só a ementa e não processa o texto completo.
- Só dizer "vigente" quando a fonte informar. Sem essa informação: "situação: consulte o texto oficial".
- Toda seção mostra a fonte e a data real da última coleta (fuso America/Sao_Paulo). Se a coleta falhar, avisar na página em vez de fingir que está atualizado.
- Resumos feitos por IA levam aviso e link para o texto oficial.
- Não dar parecer jurídico ou contábil, nem sugerir vínculo com BCB, CMN ou CVM.
- Não publicar nomes de sócios, diretores, contatos ou outros dados pessoais. O panorama mostra contagens; nada que liste pessoas físicas.
- Não inventar números, clientes ou depoimentos.
- Chaves só nos segredos do GitHub Actions e do Cloudflare; nunca em código, URLs, logs ou chat.
- Testes da coleta usam arquivos de exemplo gravados no repositório, nunca as fontes reais.

## Fontes

O que funciona em cada fonte, formatos e limites: `docs/fontes.md` (a criar na etapa 2). Confirme antes de usar; as notas de dezembro de 2026 são ponto de partida, não verdade.

## Adaptações do design system

- **Paleta e layout (26/12/2026):** Dark / Signal com cartões de painel. Fundo azulado `#0b0f14`, sinal âmbar `#ffb020` no lugar do `#B7FF00`, uma cor por órgão (BCB, CMN, CVM) e verde e vermelho só para situação. Motivo: painel de dados com números grandes e três órgãos que precisam ser reconhecidos de relance; o verde-limão do estúdio competia com as cores de órgão e de situação. Escopo: só o RegulaOS. Valores em `src/styles/tokens.css`, regras em `docs/visual.md`, contraste AA conferido por `test/contrast.test.ts`.
- Interface em português do Brasil.

## Pendências

Decisões em aberto:

- Meta de interesse e lista de quem vai receber o link.

Etapas: 1 base · 2 teste das fontes · 3 coleta de normas · 4 coleta de instituições · 5 site local · 6 publicação automática · 7 páginas por norma e SEO · 8 radar de novas empresas (base da Receita testada em 26/12/2026; lista de 22 CNAEs aprovada; coleta, páginas, sitemap e `llms.txt` escritos na branch `radar`, conferidos só com dados fictícios até a primeira coleta mensal).

Depois da publicação da etapa 7: registrar o sitemap no Search Console e no Bing (feito à mão por quem administra o site). O bloqueio de robôs de IA do Cloudflare foi conferido desligado em 26/12/2026.
