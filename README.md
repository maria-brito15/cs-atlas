# CS Atlas

**Português** · [English](README.en.md)

**Todo o Counter-Strike competitivo, conectado.** Partidas, times, jogadores, organizações, rankings, torneios e comparações em um só site, montado apenas com fontes que permitem o uso. A interface é em inglês.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Node.js 24](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)
![Podman](https://img.shields.io/badge/Podman-892CA0?logo=podman&logoColor=white)

> **Status:** primeira versão, para uso local. O repositório de ranking da Valve não tem arquivo de licença, então o site não deve ser publicado antes dessa resposta.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Como funciona](#como-funciona)
- [Como executar](#como-executar)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Modelo de dados](#modelo-de-dados)
- [Decisões de implementação](#decisões-de-implementação)
- [Segurança](#segurança)
- [Testes](#testes)
- [Melhorias futuras](#melhorias-futuras)

## Funcionalidades

- Histórico de partidas com filtros, agrupado por dia, com dia da semana e há quantos dias foi
- Perfis de times, jogadores e organizações, com elencos observados e forma recente
- Ranking da Valve (global e regional), com histórico e gráfico de evolução
- Movimentações de elenco inferidas das escalações
- Confronto direto entre times ou jogadores
- Torneios, premiações, notícias oficiais, busca global e calendário com exportação `.ics`
- Seguir times, jogadores e torneios, alertas com a página aberta, filtros salvos e layout personalizável
- Página de cobertura dos dados e painel administrativo somente leitura
- Temas claro e escuro
- Perfis com fotos (quando a identidade confere), histórico em Majors, MVPs, desempenho por período, LAN ou online, adversários e mês
- Partidas com confrontos anteriores e forma recente; lista de líderes entre jogadores
- Sistema visual único, com sete temas, contraste testado e layout responsivo

## Tecnologias

| Camada | Escolha |
|---|---|
| Framework | Next.js 16 (App Router) e React 19 |
| Linguagem | TypeScript |
| Estilos | CSS puro |
| Banco de dados | PostgreSQL 17, SQL direto e busca com `pg_trgm` |
| Sincronização | Worker em Node, com pontos de retomada no próprio banco |
| Testes | `node:test` |
| Contêiner | Podman ou Docker |

## Como funciona

1. O worker clona o repositório de ranking da Valve e importa um retrato por vez.
2. A mesma partida, listada pelos dois times e em vários retratos, é guardada uma só vez.
3. O Wikidata completa biografias quando um time em comum confirma a identidade.
4. As movimentações e os vínculos com organizações são recalculados.
5. O site lê apenas o banco.

| Fonte | O que traz |
|---|---|
| [Valve Regional Standings](https://github.com/ValveSoftware/counter-strike_regional_standings) | Partidas, escalações, rankings e premiações desde 2024 (dados de eventos fornecidos por HLTV.org) |
| [Wikidata](https://www.wikidata.org/) (CC0) | Biografias, organizações, prêmios e parte dos torneios |
| Steam Web API | Notícias oficiais |
| PandaScore | Agenda e resultados, opcional, com token |

Detalhes em [licenciamento](docs/research/licensing.md) e nos [pedidos de permissão](docs/permissions/README.md).

## Como executar

```bash
git clone https://github.com/maria-brito15/cs-atlas.git
cd cs-atlas
```

É preciso ter Node.js 24, pnpm, Podman e git.

```bash
pnpm install
pnpm db:up          # PostgreSQL em 127.0.0.1:5433
pnpm sync           # a primeira vez leva alguns minutos
pnpm dev            # http://localhost:3000
```

Com Docker ou Podman Compose:

```bash
POSTGRES_PASSWORD=troque ADMIN_TOKEN=troque-por-12-caracteres podman compose up --build
```

### Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Conexão com o PostgreSQL |
| `ADMIN_TOKEN` | Libera `/admin` (12+ caracteres, usado como senha), opcional |
| `PANDASCORE_TOKEN` | Agenda e resultados, opcional |
| `AUTO_SYNC` | O site atualiza os dados ao iniciar e quando passam de 24 h; `off` desliga |
| `POSTGRES_PASSWORD` | Senha do banco no Compose |

### Scripts

| Comando | O que faz |
|---|---|
| `pnpm sync` | Importa e atualiza os dados |
| `pnpm sync pandascore` | Atualiza só a agenda (token em `.env`) |
| `pnpm live` | Atualiza a agenda a cada 5 minutos (para partidas ao vivo) |
| `pnpm worker` | Sincroniza a cada 6 horas |
| `pnpm migrate` | Atualiza o esquema do banco |
| `pnpm build` e `pnpm start` | Versão de produção |
| `scripts/backup.sh` | Cópia de segurança do banco |

## Estrutura do projeto

```
src/
├── app/            # páginas, componentes e rotas
├── lib/            # consultas, datas, validação e identidade visual
└── ingest/         # um adaptador por fonte, sincronização e dados derivados
db/migrations/      # esquema do banco
tests/              # unitários, integração e ponta a ponta
docs/               # pesquisa, arquitetura, critérios e pedidos de permissão
```

## Modelo de dados

| Entidade | Papel |
|---|---|
| `team`, `player`, `event`, `organization` | Cadastros principais |
| `match`, `match_player` | Resultado e quem jogou por quem em cada data |
| `ranking_entry`, `team_prize` | Histórico de rankings e premiações |
| `roster_move`, `award` | Movimentações derivadas e prêmios |
| `external_id` | Origem, endereço e confiança de cada vínculo |
| `sync_run`, `import_checkpoint` | Acompanhamento das importações |

## Decisões de implementação

- **Nome não é identidade.** A partida é reconhecida por data, escalação e resultado, porque a Valve renomeia elencos.
- **Sem dados inventados.** Placar, estatística ou dado ao vivo que nenhuma fonte fornece aparece como indisponível.
- **Fontes isoladas.** A falha de uma não interrompe as outras.
- **Precisão honesta.** Datas em que só o ano é conhecido mostram só o ano.

## Segurança

- Consultas parametrizadas e validação das entradas
- Cabeçalhos de segurança e política de conteúdo (CSP)
- `/admin` inexistente sem token e comparação em tempo constante
- Sem contas de usuário: favoritos ficam no navegador
- Limite de requisições por cliente (`RATE_LIMIT`, 600 por minuto). O endereço vem de `X-Forwarded-For`, então só protege de fato atrás de um proxy reverso
- `/api/health` para monitoramento, sem detalhes de erro

## Testes

```bash
pnpm typecheck && pnpm test                          # precisa do banco no ar
pnpm build && pnpm exec next start -p 3100 &         # depois:
pnpm test:e2e                                        # precisa de dados importados
```

## Melhorias futuras

Chaves de torneios, placares por mapa, estatísticas individuais, dados ao vivo, histórico anterior a 2024, notificações por e-mail ou push e alertas de monitoramento. Parte disso depende de acesso a novas fontes.

## Análise própria

A página `/analysis` mostra uma estimativa de favorito e um ranking calculados pelo projeto (Elo por jogador, só com resultados da Valve), com o acerto medido em partidas que o modelo não tinha visto. Não serve para apostas.

Logos vêm da PandaScore; textos de perfil, da Wikipédia (CC BY-SA 4.0).

## Alertas por e-mail

Preencha `SMTP_*`, `ALERT_EMAIL_TO` e `ALERT_TEAMS` no `.env` (veja `.env.example`). A cada sincronização o projeto envia um resumo com as partidas dos times escolhidos nas próximas 24 horas, os resultados deles e as partidas de Major.

---

Desenvolvido por [Duda P. Brito](https://dudabrito.netlify.app/)

Se este projeto te ajudou, [me paga um café no Ko-fi](https://ko-fi.com/dudapbrt) ☕
