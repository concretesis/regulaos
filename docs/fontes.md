# Fontes de dados

Teste feito em 24/12/2026, a partir de um computador no Brasil. Os números abaixo são desse dia e servem para conferir a coleta, não para publicar.

## Resumo

| Fonte | Uso no portal | Situação em 24/12/2026 |
| --- | --- | --- |
| BCB, busca de normas (API JSON) | Normas do BCB e do CMN | Funciona |
| BCB, texto da norma (API JSON) | Situação e texto completo | Funciona |
| CVM, página de cada resolução (HTML) | Normas da CVM | Funciona |
| CVM, `.docx` da resolução | Texto completo | Funciona |
| CVM, feed `legislacao.xml` | Aviso de novidade | Funciona, só 10 itens |
| CVM, planilha "Estoque Regulatório" | Conferência | Desatualizada (08/09/2026) |
| BCB Olinda, `Instituicoes_em_funcionamento` | Panorama de instituições | Funciona (em dezembro dava erro 500) |
| BCB Olinda, IF.Data cadastro | Reserva para o panorama | Funciona |
| BCB, `ParticipantesSTR.csv` | Não usar no panorama | Funciona |
| BCB, campos de ligação e vigência (`exibenormativo`) | Ideia: "altera a norma X" e "vigora a partir de" | Funciona, com atraso no preenchimento (25/12) |
| BCB, `audpub` consultas ativas (HTML) | Ideia: consultas públicas abertas | Funciona com cookie de sessão (25/12) |
| CVM, lista de audiências e consultas (HTML) | Ideia: consultas públicas abertas | Funciona (25/12) |
| Receita, base do CNPJ (dados abertos, mensal) | Radar de novas empresas | Funciona, competência 2026-12 (26/12) |

Acesso de fora do Brasil: testado em 25/12/2026, às 21h35 de Brasília, na primeira execução da rotina no GitHub Actions (servidor `ubuntu-latest`). A busca de normas do BCB (92 normas), as páginas de resolução da CVM (8) e os quatro conjuntos da Olinda (1.715 instituições) responderam sem bloqueio.

Não testado: Gemini (depende da decisão sobre o resumo) e o Quadro 04 do BCB (a primeira versão não mostra datas de autorização).

## BCB e CMN: normas

### Busca

```
GET https://www.bcb.gov.br/api/search/app/normativos/buscanormativos
  ?querytext=ContentType:normativo AND contentSource:normativos
  &sortlist=Data1OWSDATE:descending
  &rowlimit=<n>&startrow=<offset>
  &refinementfilters=TipodoNormativoOWSCHCS:equals("Resolução CMN")
```

- Resposta JSON com `TotalRows` e `Rows`. Pedir 500 linhas de uma vez funcionou; o limite máximo não foi testado.
- O filtro por tipo funciona com `TipodoNormativoOWSCHCS:equals("...")`. O filtro com `RefinableString03` não devolve nada.
- Para combinar filtros: `and(TipodoNormativoOWSCHCS:equals("..."),RevogadoOWSBOOL:equals("1"))`.
- Campos de cada linha:
  - `title`: "Resolução CMN N° 5.361";
  - `TipodoNormativoOWSCHCS`: o tipo;
  - `NumeroOWSNMBR`: o número como texto decimal, "5361.0000000000";
  - `AssuntoNormativoOWSMTXT`: a ementa, embrulhada em `<div>` e com `\r\n`, então precisa de limpeza;
  - `data`: data e hora em UTC; `RefinableString01` traz a mesma data no horário de Brasília;
  - `RevogadoOWSBOOL` e `CanceladoOWSBOOL`: "0" ou "1";
  - `ResponsavelOWSText`: o departamento.
- Tipos encontrados nos 500 atos mais recentes (de 14/10 a 24/12/2026):

| Tipo | Quantidade |
| --- | --- |
| Comunicado | 406 |
| Resolução BCB | 41 |
| Instrução Normativa BCB | 19 |
| Resolução CMN | 18 |
| Ato do Presidente | 8 |
| Ato de Diretor | 5 |
| Resolução Conjunta | 2 |
| Portaria Conjunta | 1 |

  Nenhuma Circular nem Carta Circular apareceu nesse período.

### Texto completo e situação

```
GET https://www.bcb.gov.br/api/conteudo/app/normativos/exibenormativo?p1=<tipo>&p2=<número>
```

- Devolve `conteudo[0]` com estes campos: `Titulo`, `Tipo`, `Numero`, `Data`, `Assunto`, `Texto` (HTML), `Revogado`, `Cancelado`, `Atualizacoes`, `NormasVinculadas`, `VersaoNormativo`, `Documentos`, `DOU`, `Referencias`, `Voto`.
- O texto pode ser grande: a Resolução BCB 1 tem cerca de 1 MB e está na versão 43. Só buscar o texto completo quando for realmente usado.
- Para Resolução CMN 2025, 3919 e 4656, a resposta veio vazia. A busca tem 523 Resoluções CMN, o que sugere que a base só cobre os anos mais recentes. Isso não atrapalha a lista de normas recentes.

### Revogação

- A norma revogada inteira vem marcada: `Revogado = true` no texto e `RevogadoOWSBOOL = "1"` na busca. Havia 12.695 normas marcadas assim.
- **Uma norma recente pode já estar revogada:** a Resolução BCB 588, de 23/09/2026, aparece como revogada. Por isso a coleta relê a situação de todas as normas da janela a cada dia, sem guardar a situação de ontem.
- 7 dos 500 atos recentes vinham com `Cancelado = "1"`. Todos eram comunicados.

### Trechos riscados

- No `Texto`, o trecho revogado vem dentro de `<s>...</s>`, em geral com um `<span>` vermelho por dentro. Só a Resolução BCB 1 tem 951 deles.
- Não foram encontrados `<strike>`, `<del>` nem `line-through`.
- Regra: descartar todo o conteúdo dentro de `<s>` antes de qualquer outro tratamento. Um teste com trecho real da Resolução BCB 1 garante isso.

### Comunicados ficam fora

- São a maior parte dos atos (406 de 500).
- Alguns trazem dados pessoais. Exemplo: o Comunicado 46.528, de 24/12/2026, divulga nomes de pessoas eleitas para cargos de administração. Não coletar comunicados.

### Link oficial

- Formato provável: `https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=<tipo>&numero=<número>`.
- Conferir no navegador na etapa 5.

## CVM: normas

### Como achar as resoluções recentes

- **Página da resolução:** `https://conteudo.cvm.gov.br/legislacao/resolucoes/resolNNN.html`, com o número em 3 dígitos. A página tem:
  - número, data e ementa;
  - data de publicação no DOU;
  - links para o PDF (`/export/sites/cvm/legislacao/resolucoes/anexos/<faixa>/resolNNN.pdf`) e para o `.docx` (`/legislacao/resolucoes/anexos/<faixa>/resolNNN.docx`).
- **Os números são sequenciais.** A mais recente em 24/12/2026 era a 254, de 23/12/2026. A coleta pode partir da mais recente e descer número por número até sair da janela de datas.
- **Cuidado com a ordem:** as Resoluções 250 e 251 têm a mesma data, e a 253 é de uma data posterior à da 252. Ordenar sempre pela data.
- **Data no HTML:** a mesma página entrega a data em dois formatos, conforme quem pede. Para o curl vem "Wed Dec 23 18:16:00 BRST 2026"; para o `fetch` do Node vem "23/12/2026", qualquer que seja o idioma pedido. O resto da página é igual. A coleta aceita os dois formatos e usa só o dia. O "BRST" é um rótulo de horário de verão, que o Brasil não usa desde 2019.
- **Página `resolucoes.html`:** o bloco "Mais Recentes" traz só as 5 últimas e serve para achar o número mais recente.
- **Feed `https://conteudo.cvm.gov.br/feed/legislacao.xml`:** traz só os 10 últimos itens e mistura deliberações com atualizações de normas antigas. Exemplo: a Resolução 19, de 2021, aparece com data de 02/12/2026. Ali a data é a da atualização, não a da norma. Serve só como sinal de novidade.
- A sua nota de dezembro se confirma: a página HTML traz só a ementa, e o texto dos artigos está no `.docx`.

### Revogação

- A página da resolução revogada traz "(Revogada)" no título. Exemplos: Resoluções CVM 3 e 4.
- As Resoluções 1 e 2 não têm essa marca e também não estão no estoque regulatório. Sem marca clara, a situação fica como "consulte o texto oficial".
- A planilha `https://conteudo.cvm.gov.br/legislacao/resolucoes/anexos/Estoque_Regulatorio_CVM.xlsx` lista as normas em vigor por tema: 151 resoluções. Ela foi atualizada em 08/09/2026, então serve só para conferência.

### Texto (`.docx`)

- Original, como a Resolução 254: 17 parágrafos, 2 artigos e nenhum trecho riscado.
- Consolidado, como `resol019consolid_Atualizada250.docx`: 31 artigos e 38 marcas `<w:strike/>`, sendo 29 com texto. Exemplo: um parágrafo sobre "agentes autônomos de investimento", que foi revogado.
- **Regra:** descartar todo trecho com `<w:strike/>`, a menos que venha com `w:val="0"` ou `w:val="false"`. Também descartar `<w:dstrike>` e `<w:del>` (não apareceram, mas são variações do mesmo recurso).
- O nome do consolidado muda a cada alteração (`...consolid_Atualizada250.docx`). Pegar o link na página da resolução, nunca montar o nome.

### Outros tipos

A CVM também publica deliberações, ofícios circulares, pareceres de orientação e outros tipos. Quais entram depende da decisão 5. Por enquanto, só resoluções.

## Instituições

### Olinda `Instituicoes_em_funcionamento` (fonte principal)

```
GET https://olinda.bcb.gov.br/olinda/servico/Instituicoes_em_funcionamento/versao/v1/odata/<conjunto>?$format=json&$top=100000
```

| Conjunto | Linhas | Classificação |
| --- | --- | --- |
| `SedesBancoComMultCE` | 153 | `SEGMENTO` (Banco Múltiplo 127, Banco Comercial 14…) |
| `SedesSociedades` | 700 | `SEGMENTO` (Instituição de Pagamento 191, SCD 137, DTVM 101…) |
| `SedesCooperativas` | 735 | `CLASSE` (Singular 700, Central 25, Confederação 4, vazia 6) |
| `SedesConsorcios` | 129 | sem segmento (todas são administradoras de consórcio) |
| **Total** | **1.717** | 1.716 CNPJs distintos |

- A Olinda respondeu bem, em 0,2 a 3,2 segundos por conjunto.
- Há um quinto conjunto, `TomadoresDeServicosBaas`, que não entra na primeira versão.
- Uma confederação de cooperativas do RS aparece duas vezes, com o mesmo CNPJ. Remover repetidos pelo CNPJ.
- Os 27 estados aparecem, e nenhuma linha está sem estado. Os maiores são SP (740), MG (213), RS (156), PR (134) e SC (127).
- `CNPJ` é a raiz de 8 dígitos.
- **A fonte não informa a data de referência.** O portal mostra a data da coleta e diz que a fonte não informa a data-base.
- **Dados de contato:** os conjuntos trazem `ENDERECO`, `COMPLEMENTO`, `BAIRRO`, `CEP`, `DDD`, `TELEFONE`, `E_MAIL` e `SITIO_NA_INTERNET`. A coleta descarta esses campos logo na entrada e guarda só CNPJ, nome, segmento ou classe, UF e município. Um teste falha se algum campo de contato chegar ao JSON publicado.
- Os 1.717 de hoje são mais que os cerca de 1.677 de dezembro, contados por outro caminho (IF.Data e STR).
- **A contagem oscila entre pedidos.** Ainda em 24/12/2026, `SedesSociedades` devolveu 699 linhas, depois 700 e depois 699 de novo, em pedidos feitos com poucos minutos de diferença: uma companhia hipotecária entra e sai da lista. Diferenças de uma ou duas instituições entre coletas podem vir da própria fonte.
- **Como o portal conta os tipos:** usa o `SEGMENTO` oficial dos bancos e das sociedades, escrito como a fonte escreve. Nas cooperativas, usa "Cooperativa de crédito (classe)", e as que vêm sem classe aparecem como "classe não informada". Nos consórcios, usa "Administradora de consórcio". Um estado vazio ou fora da lista das 27 UFs conta como "não informado". Hoje isso não acontece com nenhuma linha.
- Primeira coleta completa (24/12/2026): 1.716 instituições, depois de tirar a confederação repetida, em 27 tipos e 27 estados.

### IF.Data cadastro (reserva)

```
GET https://olinda.bcb.gov.br/olinda/servico/IFDATA/versao/v1/odata/IfDataCadastro(AnoMes=@AnoMes)?@AnoMes=202609&$format=json
```

- Funciona e traz `SegmentoTb`, `Uf`, `Municipio`, `Situacao`, `DataInicioAtividade` e `Tcb`.
- É trimestral (a última data testada foi 202609). Serve de reserva se a Olinda principal voltar a falhar.

### `ParticipantesSTR.csv` (não usar no panorama)

- Endereço: `https://www.bcb.gov.br/content/estabilidadefinanceira/str1/ParticipantesSTR.csv`, em UTF-8 com BOM.
- Tem 473 participantes, ou seja, só quem participa do sistema de pagamentos, não todas as instituições.
- "Início da Operação" é a data de entrada no STR, não a data de autorização.

## Vigência e alterações

Conferido em 25/12/2026 com as 74 normas do BCB e do CMN da coleta de 24/12 e com as Resoluções CVM 246, 250, 253 e 254. Ainda não há código que use estes campos.

### BCB e CMN

A resposta de `exibenormativo` (ver "Texto completo e situação") traz quatro campos úteis:

- `NormasVinculadas`: lista de normas ligadas, no formato `TIPO;@número;@ano;#`. Exemplo: `RESOLUÇÃO BCB;@92;@2021;#RESOLUÇÃO BCB;@15;@2020;#`. Veio preenchido em 63 das 74 normas. O campo não diz se a ligação é "altera", "revoga" ou "é alterada por".
- `Atualizacoes`: aparece na norma **alterada** e diz quem a alterou, o tipo de mudança e a partir de quando. Exemplo na Resolução BCB 15: "Resolução BCB nº 640/2026 - Alteração a partir da data da publicação." e "Resolução BCB nº 618/2026 - Alteração a partir de 1º/1/2027." Na Resolução BCB 588: "Resolução BCB nº 591/2026 - Revogação total." É texto livre, separado por `;#`. Nenhuma das 74 normas recentes tinha esse campo, o que faz sentido, porque elas ainda não foram alteradas.
- `Referencias`: texto livre com a base legal e, às vezes, o que a norma altera ("Altera, a partir de 1º/10/2026, Circular BCB nº 3.978/2020 - Dá nova redação: ..."). Só 2 das 74 tinham esse campo.
- `DOU`: "Publicada no DOU de 24/12/2026, Seção 1, p. 48." Veio em 58 das 74.

**Os campos são preenchidos com atraso.** As normas sem `NormasVinculadas` ou sem `DOU` são, em sua maioria, as das últimas duas semanas. A Instrução Normativa BCB 799, de 23/12, veio com os quatro campos vazios. Quem usar esses campos precisa relê-los nos dias seguintes.

**Vigência:** o campo não existe; ela está só no texto, no artigo "Esta Resolução entra em vigor...". Nas 74 normas:

| Forma | Quantidade |
| --- | --- |
| Na data da publicação | 33 |
| Data fixa ("em 1º de março de 2027") | 30 |
| Várias datas, por artigo ("I - 1º de janeiro de 2027, em relação ao art. ...") | 10 |
| Sem a frase | 1 (IN BCB 793) |

- "Na data da publicação" depende da data do DOU, que pode chegar atrasada (ver acima).
- Uma norma que altera outra pode citar a cláusula de vigência da norma alterada. Na IN BCB 799, a frase aparece duas vezes, e só a última é dela. Pegar sempre a última cláusula, depois de descartar os trechos riscados.
- Ementas que começam com "Altera" ou "Revoga": 55 das 74. Delas, 48 tinham `NormasVinculadas`.
- **Dados pessoais:** o `Texto` termina com o nome e o cargo de quem assina. Se o texto completo for usado, não publicar esse trecho.

### CVM

- **Não há campo estruturado.** A ligação está só na ementa ("Altera a Resolução CVM nº 19, de 25 de fevereiro de 2021") e no texto dos artigos.
- A página da norma alterada traz uma linha "ALTERADA pela Resolução 179/23 e 250/26". Na Resolução 19, a 254 (de 23/12) ainda não aparecia nessa linha: também há atraso.
- **Vigência:** está no último artigo do `.docx`. Formas encontradas: "na data de sua publicação" (246 e 253), data fixa ("em 1º de dezembro de 2026", 250) e prazo relativo ("no primeiro dia do primeiro mês subsequente ao de sua publicação", 254). Os dois casos que dependem da publicação usam a data do DOU que está na página da resolução.
- A regra dos trechos riscados (`<w:strike/>`) vale aqui também.

### Conclusão

- Mostrar "altera a norma X" é viável no BCB com `NormasVinculadas` mais a ementa. Na CVM, só lendo a ementa.
- Mostrar "vigora a partir de" exige ler o texto e tratar quatro formas diferentes, mais a data do DOU. Quando a forma não for reconhecida, mostrar "vigência: consulte o texto oficial", como já se faz com a situação.

## Consultas públicas

Conferido em 25/12/2026. Ainda não há código de coleta.

### BCB

```
GET https://www3.bcb.gov.br/audpub/AudienciasAtivas
```

- A página antiga `www.bcb.gov.br/estabilidadefinanceira/consultaspublicas` dá 404. A API `api/servico/sitebcb/hub?tipo='consultaspublicas'` devolve uma lista vazia.
- O sistema `audpub` é HTML gerado no servidor, sem API. A primeira chamada redireciona para `AudienciasAtivas?0` e grava um cookie de sessão: o curl só funciona com `-c`/`-b` (pote de cookies). Sem ele, a resposta é um 302 sem fim.
- Para cada consulta aberta, a lista traz número ("131/2026"), "Data final da consulta" (DD/MM/AAAA) e descrição. Em 25/12/2026 havia 3 abertas: 131/2026 (até 24/01/2027), 132/2026 e 133/2026 (até 24/02/2027).
- Os links "Detalhar consulta" são de sessão (`?0-1.ILinkListener-...`). A página de detalhe tem endereço fixo (`DetalharAudienciaPage?audienciaId=921`), mas o `audienciaId` não é o número da consulta e não aparece na lista.
- **A página de detalhe lista as sugestões recebidas com o nome completo de quem as enviou.** Nunca coletar nem publicar essa página. A lista de consultas abertas não tem nomes.
- Consultas encerradas: `https://www3.bcb.gov.br/audpub/AudienciasEncerradas`.
- Link para o público: a lista de consultas abertas, porque o detalhe não tem endereço estável a partir da lista.

### CVM

```
GET https://conteudo.cvm.gov.br/system/modules/br.com.squadra.principal/elements/resultadoAudienciaPublica.jsp?itensPagina=400
```

- É o fragmento HTML que alimenta `https://conteudo.cvm.gov.br/audiencias_publicas/index.html`. Funciona com curl, sem cookie. Com `itensPagina=400`, veio tudo: 346 consultas.
- Colunas: edital ("Consulta Pública SDM 07/2025", com link para a página do edital), tema, prazo para manifestação e fase.
- O prazo tem o mesmo problema de formato das resoluções: para o curl vem "Mon Dec 07 13:32:00 BRST 2026".
- Fases encontradas: "Norma publicada" (322), "Em análise" (13) e "Encerrada sem edição de norma" (10). **Não há fase "aberta"**: a consulta está aberta enquanto o prazo não passou. Em 25/12/2026, nenhuma estava aberta; o último prazo era 07/12/2026.
- Há duas áreas: SDM (normas de mercado) e SNC (normas contábeis, que aprovam pronunciamentos do CPC).
- **A página do edital lista as manifestações recebidas, e algumas levam o nome de pessoas físicas.** Usar só a lista; da página do edital, no máximo o link.

### Conclusão

- As duas fontes dão número, prazo, tema e link, que é o necessário para "consultas abertas, com prazo".
- O BCB precisa do pote de cookies e pode mudar sem aviso, porque é um sistema web antigo. A CVM é mais simples.
- O volume é pequeno: 3 consultas abertas no BCB e nenhuma na CVM em 25/12/2026. A seção ficaria vazia em muitos dias, e então precisa dizer isso claramente.

## Receita Federal: base do CNPJ (radar)

Teste feito em 26/12/2026, num computador no Brasil, com a competência de dezembro de 2026 (arquivos de 13/12/2026). Nenhum código de coleta: só medição. Os arquivos foram lidos compactados, só os campos abaixo foram lidos, e só contagens foram guardadas. Endereço, telefone, e-mail, razão social e nomes não foram lidos. Os arquivos foram apagados depois do teste.

### Onde está

- Servidor de arquivos da Receita: `https://arquivos.receitafederal.gov.br/`. A página inicial redireciona para o link público `index.php/s/gn672Ad4CF8N6TK`, que é aberto (não é segredo nem chave). A base fica em `Dados/Cadastros/CNPJ/AAAA-MM/`, uma pasta por mês; em 26/12/2026 havia de `2026-07` a `2026-12`.
- Listar a pasta: `PROPFIND` em `https://arquivos.receitafederal.gov.br/public.php/webdav/Dados/Cadastros/CNPJ/AAAA-MM/`, com o código do link como usuário e senha vazia. A resposta traz nome, tamanho e data de cada arquivo, o que permite conferir o download.
- Baixar: `https://arquivos.receitafederal.gov.br/public.php/dav/files/gn672Ad4CF8N6TK/Dados/Cadastros/CNPJ/AAAA-MM/<arquivo>.zip`.
- Não funcionam mais: `dadosabertos.rfb.gov.br` (não responde), `arquivos.receitafederal.gov.br/dados/cnpj/...` (404) e a página antiga de "dados públicos CNPJ" no gov.br (pede login). A Receita mudou os caminhos em janeiro de 2026, segundo o projeto público `rictom/cnpj-sqlite`; o link pode mudar de novo.
- Dicionário de dados: `https://www.gov.br/receitafederal/dados/cnpj-metadados.pdf` (6 páginas, baixado em 26/12/2026).

### Tamanho

| Tabela | Arquivos | Compactado | Descompactado | Linhas |
| --- | --- | --- | --- | --- |
| Estabelecimentos | 10 | 5,39 GB | 17,5 GB | 74.791.846 |
| Empresas | 10 | 1,40 GB | 5,6 GB | 71.476.474 |
| Sócios (não baixado) | 10 | 0,70 GB | — | — |
| Simples e MEI (não baixado) | 1 | 0,32 GB | — | — |
| Tabelas de códigos (CNAE, natureza jurídica etc.) | 6 | menos de 1 MB | — | — |
| **Total da competência** | **37** | **7,92 GB** | | |

- Cada tabela vem em dez partes: as partes 1 a 9 têm o mesmo número de linhas, e a parte 0 leva o resto (Estabelecimentos0 tem 2,35 GB sozinho).
- Download: um arquivo por vez começou a 3 MB/s e caiu para 0,8 MB/s. Três ao mesmo tempo deram 5,5 MB/s, e os 6,8 GB do teste chegaram em 17 minutos.
- Leitura: 4,5 minutos para as duas tabelas, com pico de 1,6 GB de memória num script que guardava 1,2 milhão de linhas. A coleta guardaria só os CNAEs da lista, bem menos que isso.
- Para o GitHub Actions: rodar uma vez por mês (a Receita publica uma base por mês). Os 6,8 GB cabem no disco do servidor, e o tempo fica bem abaixo do limite de 6 horas por tarefa. A rotina precisa tentar de novo quando o servidor da Receita estiver lento e, se falhar, manter a última base boa e avisar no site.

### Campos que existem de verdade

Conferidos contra o dicionário: todas as linhas de Estabelecimentos têm 30 campos, e todas as de Empresas têm 7.

- **Estabelecimentos (usados no teste):** CNPJ básico (8 dígitos), matriz ou filial, situação cadastral, data de início da atividade (`AAAAMMDD`), CNAE principal, CNAEs secundários (separados por vírgula), UF e código do município.
- **Estabelecimentos (não lidos):** nome fantasia, endereço completo, dois telefones, fax e e-mail. Eles existem na base; o radar não deve ler nem guardar.
- **Empresas (usados):** natureza jurídica e capital social (com vírgula decimal). Também existem razão social, qualificação do responsável, porte (00, 01 micro, 03 pequeno porte, 05 demais) e ente federativo. Em empresário individual, a razão social costuma ser o nome da pessoa.
- **Sócios (pelo dicionário, não baixado):** identificador (1 pessoa jurídica, 2 pessoa física, 3 estrangeiro), nome ou razão social, CPF ou CNPJ (CPF com dígitos ocultos), qualificação, data de entrada, representante legal e faixa etária. Dá para contar sócios pessoa física sem ler o nome. O projeto `rictom/cnpj-sqlite` diz que, desde agosto de 2026, o sócio pessoa jurídica traz só a raiz do CNPJ; não conferido.
- **MEI:** a opção pelo MEI fica só no arquivo do Simples, que não foi baixado. A natureza "Empresário (Individual)" aparece em 757 das empresas recentes com CNAE financeiro principal.
- **Situação cadastral:** na base vem com dois dígitos (`02` ativa), embora o dicionário escreva "2". Distribuição dos estabelecimentos: baixada 35.350.936, ativa 28.951.681, inapta 10.049.855, suspensa 328.121, nula 111.253.
- **CNPJ alfanumérico:** nenhuma raiz com letra nesta competência. A Receita anunciou o primeiro CNPJ alfanumérico em julho de 2026, então a coleta precisa tratar o CNPJ como texto.
- **Caracteres nulos:** duas linhas (em Estabelecimentos0 e 3) trazem um caractere nulo que derruba o leitor de CSV. Removê-lo antes de ler.
- **Não existe:** data de autorização, data em que a empresa apareceu na base, nem qualquer ligação com o BCB. "Nova nesta coleta" só sai comparando com o retrato do mês anterior.

### Volume mensal com CNAE financeiro

Matrizes abertas no mês com CNAE principal ou secundário nas divisões 64, 65 ou 66 (todas as atividades financeiras, de seguros e auxiliares). Os cortes são acumulados da esquerda para a direita.

| Mês de abertura | Todas | Ativas | Ativas, sem empresário individual | + capital ≥ R$ 10 mil | + capital ≥ R$ 100 mil | + capital ≥ R$ 1 milhão |
| --- | --- | --- | --- | --- | --- | --- |
| dez/2025 | 13.038 | 12.439 | 12.358 | 9.961 | 6.799 | 3.539 |
| jan/2026 | 10.188 | 9.445 | 9.336 | 7.250 | 4.055 | 1.781 |
| fev/2026 | 9.279 | 8.648 | 8.536 | 6.474 | 3.280 | 1.242 |
| mar/2026 | 11.153 | 10.487 | 10.362 | 7.677 | 3.947 | 1.419 |
| abr/2026 | 9.207 | 8.639 | 8.528 | 6.386 | 3.204 | 1.183 |
| mai/2026 | 8.693 | 8.236 | 8.135 | 5.840 | 2.898 | 1.010 |
| jun/2026 | 9.243 | 8.817 | 8.695 | 6.108 | 3.075 | 1.092 |
| jul/2026 | 9.512 | 9.256 | 9.132 | 6.510 | 3.240 | 1.124 |
| ago/2026 | 9.730 | 9.529 | 9.418 | 6.865 | 3.368 | 1.260 |
| set/2026 | 9.372 | 9.248 | 9.152 | 6.533 | 3.340 | 1.213 |
| out/2026 | 9.427 | 9.348 | 9.267 | 6.482 | 3.174 | 1.194 |
| nov/2026 | 9.811 | 9.772 | 9.694 | 6.852 | 3.653 | 1.515 |
| dez/2026 (até 13/12) | 4.774 | 4.763 | 4.723 | 3.522 | 2.033 | 905 |

- São cerca de 9 a 10 mil por mês, e a maior parte não tem nada a ver com o BCB. Entre as abertas desde dezembro de 2025, 57.657 são holdings de instituições não financeiras (6462-0/00), 8.050 outras sociedades de participação, 6.947 corretores de seguros e 4.690 fundos de investimento.
- Os cortes de situação e de empresário individual quase não mudam o volume. O capital mínimo é o corte que pesa.

### Cruzamento com o BCB por CNPJ

Lista do BCB lida na Olinda em 26/12/2026, às 15h42 de Brasília: 1.715 instituições em funcionamento, com CNPJ de 8 dígitos.

- **Todas as 1.715 foram encontradas na Receita pela raiz do CNPJ**, como matriz. 1.714 estão ativas; 1 está inapta. Nesse sentido do cruzamento, o casamento por nome não é necessário.
- CNAE principal das autorizadas: 1.389 estão nos CNAEs da lista proposta abaixo; 243 nos CNAEs genéricos (quadro "Ambíguos"); 83 em CNAEs fora das divisões financeiras, como 8299-7/99, 7490-1/04, 8291-1/00 e 6202-3/00 (instituições de pagamento) e 9430-8/00 (administradoras de consórcio).
- Instituições de pagamento e sociedades de crédito direto usam sobretudo CNAEs genéricos: 86 IPs e 36 SCDs no 6619-3/99, 60 SCDs no 6499-9/99. Esses CNAEs são divididos com milhares de empresas que o BCB não lista.
- Das 319 empresas abertas desde dezembro de 2025, ativas e com CNAE da lista proposta, só 6 já constam do BCB. Uma instituição leva meses ou anos entre abrir a empresa e ser autorizada, então uma empresa nova "sem autorização encontrada" é o caso comum.

### Lista de CNAEs (aprovada em 26/12/2026)

A lista de 22 CNAEs abaixo foi aprovada como estava e virou `src/collect/radar-cnaes.ts`. Quem administra o projeto pode ajustá-la; qualquer mudança vale nos dois lugares.

Proposta pela descrição oficial do CNAE: atividades que, pelo nome, são de instituição que funciona com autorização do BCB. Não é parecer jurídico. Quem administra o projeto revisa antes de virar código. "Ativas" conta matrizes ativas com o CNAE como atividade principal; "no BCB" conta as que casam por CNPJ com a lista de 26/12/2026; "novas" conta as abertas desde 01/12/2025.

**Proposta para a lista principal (22 CNAEs)**

| CNAE | Nome oficial | Ativas | No BCB | Novas | Novas no BCB | Segmento do BCB |
| --- | --- | --- | --- | --- | --- | --- |
| 6421-2/00 | Bancos comerciais | 210 | 19 | 13 | 0 | Banco comercial |
| 6422-1/00 | Bancos múltiplos, com carteira comercial | 197 | 97 | 9 | 0 | Banco múltiplo |
| 6423-9/00 | Caixas econômicas | 1 | 1 | 0 | 0 | Caixa econômica |
| 6424-7/01 | Bancos cooperativos | 4 | 2 | 0 | 0 | Banco cooperativo |
| 6424-7/02 | Cooperativas centrais de crédito | 32 | 24 | 2 | 0 | Cooperativa de crédito (central) |
| 6424-7/03 | Cooperativas de crédito mútuo | 749 | 650 | 2 | 0 | Cooperativa de crédito |
| 6424-7/04 | Cooperativas de crédito rural | 106 | 56 | 5 | 0 | Cooperativa de crédito |
| 6431-0/00 | Bancos múltiplos, sem carteira comercial | 38 | 28 | 1 | 0 | Banco múltiplo |
| 6432-8/00 | Bancos de investimento | 33 | 12 | 0 | 0 | Banco de investimento |
| 6433-6/00 | Bancos de desenvolvimento | 12 | 4 | 1 | 0 | Banco de desenvolvimento |
| 6434-4/00 | Agências de fomento | 59 | 16 | 0 | 0 | Agência de fomento |
| 6435-2/01 | Sociedades de crédito imobiliário | 26 | 0 | 2 | 0 | Sociedade de crédito imobiliário |
| 6435-2/02 | Associações de poupança e empréstimo | 11 | 1 | 0 | 0 | Associação de poupança e empréstimo |
| 6435-2/03 | Companhias hipotecárias | 6 | 4 | 0 | 0 | Companhia hipotecária |
| 6436-1/00 | Sociedades de crédito, financiamento e investimento - financeiras | 501 | 110 | 40 | 4 | Financeira (SCFI) |
| 6437-9/00 | Sociedades de crédito ao microempreendedor | 68 | 18 | 14 | 0 | Sociedade de crédito ao microempreendedor |
| 6438-7/01 | Bancos de câmbio | 11 | 5 | 0 | 0 | Banco de câmbio |
| 6440-9/00 | Arrendamento mercantil | 231 | 17 | 30 | 0 | Arrendamento mercantil |
| 6493-0/00 | Administração de consórcios para aquisição de bens e direitos | 1.469 | 121 | 180 | 0 | Administradora de consórcio |
| 6612-6/01 | Corretoras de títulos e valores mobiliários | 193 | 53 | 10 | 0 | Corretora de TVM |
| 6612-6/02 | Distribuidoras de títulos e valores mobiliários | 152 | 101 | 4 | 2 | Distribuidora de TVM |
| 6612-6/03 | Corretoras de câmbio | 91 | 50 | 6 | 0 | Corretora de câmbio |
| | **Total** | **4.200** | **1.389** | **319** | **6** | |

**Ambíguos (fora da proposta até decisão)**

| CNAE | Nome oficial | Ativas | No BCB | Novas | Novas no BCB | Observação |
| --- | --- | --- | --- | --- | --- | --- |
| 6619-3/99 | Outras atividades auxiliares dos serviços financeiros não especificadas anteriormente | 14.495 | 131 | 3.917 | 0 | Onde estão 86 instituições de pagamento e 36 SCDs autorizadas, entre 14 mil empresas |
| 6499-9/99 | Outras atividades de serviços financeiros não especificadas anteriormente | 3.161 | 72 | 723 | 0 | 60 SCDs e 6 IPs autorizadas, entre 3 mil empresas |
| 6438-7/99 | Outras instituições de intermediação não-monetária não especificadas anteriormente | 318 | 13 | 125 | 1 | 13 SCDs autorizadas |
| 6613-4/00 | Administração de cartões de crédito | 702 | 24 | 63 | 0 | 24 IPs autorizadas (emissores de cartão) |
| 6619-3/05 | Operadoras de cartões de débito | 45 | 3 | 3 | 0 | 3 autorizadas |
| 6619-3/03 | Representações de bancos estrangeiros | 76 | 0 | 5 | 0 | Representação de banco estrangeiro; nenhuma na lista do BCB |
| | **Total** | **18.797** | **243** | **4.836** | **1** | |

**Fora:** holdings (6461-1/00, 6462-0/00, 6463-8/00), fundos e clubes de investimento (6470-1, 6499-9/01, 6499-9/02), securitização (6492-1/00), factoring (6491-3/00), correspondentes (6619-3/02), agentes de investimento (6612-6/05), bolsas e balcão (6611-8), administração de fundos (6630-4/00), seguros, capitalização, previdência e planos de saúde (65 e 6621 a 6629). Pela descrição, são atividades fiscalizadas pela CVM, pela SUSEP ou pela ANS, ou que não pedem autorização do BCB. Também fora: 6410-7/00 (o próprio Banco Central).

### Conclusões

- A base serve para o radar: tem CNAE, situação, data de início, UF, município, capital e natureza jurídica, e casa 100% com o BCB pela raiz do CNPJ.
- Com a lista proposta, a lista principal é pequena: cerca de 25 empresas novas por mês e 2.811 ativas no estoque sem autorização encontrada. Cabe com folga no limite de 20 mil arquivos do Cloudflare Pages.
- Dois terços do estoque da lista proposta não aparecem no BCB. A base não diz por quê: empresa antiga, em liquidação, autorizada mas fora da lista "em funcionamento", ou com o CNAE errado. O rótulo literal "sem autorização encontrada na coleta de [data]" continua correto, mas a lista fica mais útil se mostrar só empresas abertas recentemente. Decidido em 26/12/2026: janela de 24 meses na lista principal; o resto fica no arquivo do radar, por segmento. Mudado em 27/12/2026: o site mostra pelo nome só as 30 últimas abertas no mês anterior ao da base; do mês da base, só números; segmentos e arquivo só com contagens; a lista completa vai por e-mail.
- Instituições de pagamento e SCDs quase não aparecem na lista proposta, porque usam CNAEs genéricos. Incluir os ambíguos multiplicaria a lista por 15, com cerca de 390 novas por mês, e a maioria seria de empresas que não são instituições financeiras. Decidido em 26/12/2026: só 6619-3/99 e 6499-9/99 entram como genéricos. Ficam fora da lista principal e só ganham ficha quando a empresa entra na lista do BCB. Os outros quatro do quadro (6438-7/99, 6613-4/00, 6619-3/05 e 6619-3/03) ficam fora do radar.
- Para as fichas: o identificador de sócio permite contar sócios pessoa física sem ler o nome; isso pede baixar o arquivo de sócios (0,70 GB) na coleta.

### Sinal forte e sinal fraco (27/12/2026)

Na base de dezembro de 2026, 356 das 620 empresas da lista principal eram de consórcio, e a lista de novembro misturava consórcios de obra com capital zero, empresas do exterior e uma sucursal de banco estrangeiro com empresas novas que interessam a quem prospecta. A classificação fica em `src/site/signal.ts` e é só uma ordem: ninguém sai da lista, e os totais, a lista pública e as fichas não mudam. Uma empresa tem sinal fraco quando tem pelo menos um destes dados na Receita:

| Critério | Regra |
| --- | --- |
| Capital zero | capital social igual a 0 (capital em branco não conta) |
| Exterior | UF `EX` |
| Natureza estrangeira | 2178 (Estabelecimento, no Brasil, de Sociedade Estrangeira), 2216 (Empresa Domiciliada no Exterior) ou 3212 (Fundação ou Associação Domiciliada no Exterior) |
| Consórcio | natureza 1210 (Consórcio Público), 2151 (Consórcio de Sociedades) ou 2291 (Consórcio Simples); ou nome que começa com "Consórcio", tem a sigla SPE como palavra ou junta "Consórcio" e "Obra" |
| Nome com números no lugar de letras | um 0 sozinho colado a uma letra ("CREDIT0", "AYM0RE") ou um 1 entre letras ("FICT1CIA"); números comuns, como "10 CREDITO" ou "2026", não contam |

As demais têm sinal forte. Administradoras e consultorias de consórcio ("ADMINISTRADORA DE CONSORCIOS", "CONSULTORIA EM CONSORCIO") continuam com sinal forte, porque o nome não começa com "Consórcio".

- A página do radar mostra os critérios em linguagem simples, e as listas nomeadas (radar, segmentos e as três do card da home) põem primeiro as de sinal forte, com "Ver todas" para as de sinal fraco.
- A ficha não mostra a classificação. Ela já traz capital, UF e natureza jurídica, que são fatos.
- O critério do nome serve só para revisão interna. Nenhum texto diz que a empresa é fraude, golpe ou imitação.
- Novembro de 2026, com a base de dezembro: 16 empresas com sinal forte e 7 com sinal fraco (3 consórcios de obra com capital zero, 3 do exterior e 1 nome com zeros). Nos 24 meses, 198 das 620 têm sinal fraco.
- A lista enviada por e-mail traz a coluna "Sinal", com "forte" ou "fraco".

## Cuidados para a coleta

- Ser educado com as fontes: uma coleta por dia, pausa entre pedidos e um User-Agent genérico.
- Testes usam arquivos de exemplo gravados no repositório: trecho de `Texto` com `<s>`, `.docx` com `<w:strike/>`, resposta da busca e resposta da Olinda já sem campos de contato. Nunca acessar as fontes de verdade nos testes.
- Datas no fuso America/Sao_Paulo. A busca do BCB entrega em UTC.
