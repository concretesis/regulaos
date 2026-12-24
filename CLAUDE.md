# RegulaOS (CS—012)

Regras comuns do estúdio: `../../CLAUDE.md` e `../../standards/DEVELOPMENT.md`.

Portal público de inteligência regulatória do mercado financeiro brasileiro. Esta primeira versão serve para descobrir se há interessados antes de construir um SaaS.

- **Público provável (não validado):** consultorias regulatórias, escritórios de advocacia financeira, gestoras e estruturadores de fintechs e fundos.
- **O que resolve:** reúne em um lugar as normas recentes do BCB, do CMN e da CVM e o panorama das instituições em funcionamento, sempre com fonte, data da coleta e link oficial.
- **Relação com o estúdio:** projeto de dados públicos, como o POA Legal: coleta automática, site estático e transparência sobre a origem e a data dos dados.

Projeto novo, feito do zero. Não procure nem reaproveite código, banco ou textos de versões anteriores.

## Escopo da primeira versão

- Normas recentes do BCB, do CMN e da CVM: número, data, resumo curto e link para o texto oficial.
- Panorama das instituições em funcionamento, por tipo e por estado.
- Convite para escrever a contato@concretesis.dev, com um assunto diferente por botão.

Fora do escopo: login, cadastro, cobrança, planos e preços, chat com IA, watchlists, dossiês e white-label. Não crie tabelas, telas ou código "para o futuro".

## Arquitetura

- Site estático gerado por uma coleta diária, sem banco de dados.
- Coleta e site em TypeScript (strict); site em Astro; testes em Vitest.
- A coleta grava arquivos JSON; o Astro gera as páginas a partir deles.
- Agendamento diário no GitHub Actions; publicação no Cloudflare Pages.
- Sem banco: o site publicado guarda os dados da última coleta boa. A coleta seguinte lê esses arquivos para manter dados quando uma fonte falhar e para reaproveitar resumos.
- Repositório: GitHub `concretesis/<repo>`, como o POA Legal. Não coloque nome pessoal nem conta pessoal no repositório, no site ou nos commits públicos.

## Regras do projeto (não quebrar)

- Nunca mostrar norma revogada como vigente. Trechos riscados nos textos do BCB são revogados: descarte-os antes de qualquer tratamento, com teste que falha se algum passar.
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

- Nenhuma por enquanto. Tema Dark / Signal e layout de ferramenta: tabelas legíveis e navegação previsível, sem ruído sobre os dados.
- Interface em português do Brasil.

## Pendências

Decisões em aberto:

- Resumo: ementa oficial ou resumo por IA (Gemini).
- Normas recentes: período (30, 60 ou 90 dias) e tipos incluídos.
- Panorama: só contagens ou lista de nomes; só BCB ou também CVM.
- Endereço: subdomínio de `concretesis.dev` ou domínio próprio.
- Meta de interesse e lista de quem vai receber o link.

Etapas: 1 base · 2 teste das fontes · 3 coleta de normas · 4 coleta de instituições · 5 site local · 6 publicação automática · 7 resumos por IA (se escolhido).
