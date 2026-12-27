# Visual do RegulaOS

Direção aprovada em 26/12/2026: **Dark / Signal com cartões de painel**. É uma adaptação do design system do estúdio, registrada no `CLAUDE.md` (seção "Adaptações do design system"). Os valores ficam só em `src/styles/tokens.css`; o teste `test/contrast.test.ts` lê esse arquivo e falha se algum texto ficar abaixo do contraste AA.

## Paleta

| Papel | Token | Valor | Uso |
| --- | --- | --- | --- |
| Fundo | `--color-background` | `#0b0f14` | Fundo da página |
| Painel | `--color-surface` | `#121a23` | Cartões e painéis |
| Painel elevado | `--color-surface-elevated` | `#1a2430` | Cartão em foco ou destacado |
| Texto | `--color-text` | `#e8eef4` | Texto principal (15:1 no painel) |
| Texto secundário | `--color-text-secondary` | `#9fb0c0` | Apoio, legendas (7,9:1) |
| Texto apagado | `--color-text-muted` | `#8a9bad` | Fonte e data, metadados (6,2:1) |
| Borda | `--color-border` | `#2a3846` | Divisão de painéis (decorativa) |
| Borda forte | `--color-border-strong` | `#5d7389` | Contorno de botões e filtros (3:1) |
| Sinal | `--color-accent` | `#ffb020` | Números principais, gráfico principal, foco, botão principal |
| Revogação | `--color-status-danger` | `#ff6b6b` | Só "Revogada" (e prazo vencendo, quando existir) |
| Positivo | `--color-status-positive` | `#4ade80` | Só situação positiva confirmada pela fonte. Hoje nenhuma: o site nunca diz "vigente" |
| BCB | `--color-body-bcb` | `#5cc8ff` | Selo, gráfico e filtro do BCB |
| CMN | `--color-body-cmn` | `#b39dff` | Selo, gráfico e filtro do CMN |
| CVM | `--color-body-cvm` | `#ff8fcf` | Selo, gráfico e filtro da CVM |

## Regras de uso

- **Um sinal por região.** O âmbar marca o que importa naquele bloco: o número grande, a barra do gráfico principal, o pico. Não serve de enfeite.
- **Cor nunca sozinha.** Selo de órgão sempre com a sigla; situação sempre com a etiqueta em texto; pico do gráfico sempre com o rótulo "pico".
- **Órgãos não competem com o sinal.** As três cores de órgão aparecem em selos e barras pequenas, nunca em números grandes ou fundos de painel.
- **Verde e vermelho têm um único uso cada** (tabela acima). Nada de verde para "sem revogação registrada": isso não é confirmação de vigência.
- **Painéis:** borda de 1px `--color-border`, raio `--radius-panel` (6px), sem sombra. Selos e botões usam `--radius` (3px).
- **Telas estreitas (até 48rem):** o menu fica numa linha que rola de lado, com a borda direita esmaecida, e a seção atual leva o traço âmbar embaixo (e `aria-current`). A tabela de empresas vira um cartão por empresa até 40rem, com cada campo rotulado e o nome cortado em três linhas (o nome completo fica no `title` e na ficha). Entre 40rem e a largura da tabela, a coluna da empresa fica fixa e uma sombra na borda direita mostra que há mais colunas.
- **Tabela escondida de gráfico:** a classe `visually-hidden` vai num `div` em volta da tabela, nunca na própria tabela, porque tabela não encolhe a 1px e empurra a página para o lado.

## Tipografia

- Space Grotesk para manchetes, números grandes e texto. Números grandes com `font-variant-numeric: tabular-nums`.
- IBM Plex Mono para datas, números de norma em listas e linhas de fonte e coleta.
- Sem rótulos em caixa alta. Manchetes curtas, em caixa de frase.

## Gráficos

- SVG ou CSS gerados no build, sem biblioteca no navegador.
- Cada gráfico responde uma pergunta e traz embaixo a fonte e a data da coleta. Gráfico sem data não entra.
- Cada gráfico tem alternativa em tabela para leitor de tela.
- Os números vêm dos mesmos dados das páginas de detalhe. Se divergirem, é bug.

## Critérios registrados

- **Normas por semana:** semanas de 7 dias contadas para trás a partir do dia da coleta, cobrindo os 90 dias. **Pico** = semana com mais normas; empate fica com a mais recente.
- **Segmentos:** uma norma entra num segmento quando a ementa cita o segmento (regras em `src/site/segments.ts`, mostradas na home). Só vira filtro o segmento com pelo menos 3 normas nos últimos 90 dias. A regra diz "a ementa cita", não "a norma se aplica a": isso seria parecer.
- **Destaque da semana:** entre as normas com data nos últimos 7 dias até a coleta, a que cita mais segmentos; empate fica com a mais recente. Se nenhuma citar segmento, não há destaque. A frase mostrada é o começo da ementa oficial, sem reescrita.
- **Números do topo:** normas nos últimos 90 dias e normas que citam o segmento mais citado. O cartão de próximo prazo só aparece quando a coleta tiver prazos; hoje não tem.
