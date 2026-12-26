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

## Cuidados para a coleta

- Ser educado com as fontes: uma coleta por dia, pausa entre pedidos e um User-Agent genérico.
- Testes usam arquivos de exemplo gravados no repositório: trecho de `Texto` com `<s>`, `.docx` com `<w:strike/>`, resposta da busca e resposta da Olinda já sem campos de contato. Nunca acessar as fontes de verdade nos testes.
- Datas no fuso America/Sao_Paulo. A busca do BCB entrega em UTC.
