# api1: API do Rei do Açaí

Contexto: **PESSOAL** (repositório `MatheusAnsolin/api1`). Regras globais em `~/.claude/CLAUDE.md`.

## Onde está o produto
Toda a documentação de produto vive no repositório irmão **`../rei/docs/`** (ADR 0001):
- `versoes/v1.0.md`: critérios de aceite (CAs marcados `[api]` são deste repo).
- `PROGRESSO.md`: estado vivo do loop. **Leia primeiro ao retomar.**
- `produto/regras-de-negocio.md`, `produto/glossario.md`, `decisoes/`.

## Comandos (harness, mesmos nomes em todos os projetos)
| Comando | Faz |
|---|---|
| `npm run setup` | instala, cria `.env`, sobe o Postgres e aplica migrations |
| `npm run dev` | Postgres + migrations + API em watch (porta 3000) |
| `npm run lint` | oxlint + `tsc --noEmit` + prettier check |
| `npm test` | testes unitários (Vitest, sem rede/banco) |
| `npm run test:e2e` | e2e com Supertest contra o banco `rei_test` (Postgres do compose, porta 5433) |
| `npm run verify` | **portão**: lint + test + e2e + build. Tem que passar antes de todo commit |
| `npm run smoke -- <url>` | checa `/health` e `/health/ready` de um ambiente |
| `docker compose --profile full up -d --build --wait` | API em container (usado pelo e2e do web e pela demo) |

## Convenções
- NestJS 12, **ESM**: imports relativos terminam em `.js`; não existe `__dirname` (use `import.meta.dirname`). Mocks com `vi.fn()`.
- Prisma 7.10 (fixado; a 8 ainda é RC): cliente gerado em `src/generated/prisma` (`npm run db:generate`), conexão via `@prisma/adapter-pg`. Migrations versionadas: `npm run db:migrate -- --name <nome>`.
- Pacotes first-party do Nest antes de bibliotecas de terceiros (config, terminus, throttler, schedule, swagger). Índice da doc: https://docs.nestjs.com/llms.txt
- Dinheiro sempre em **centavos (Int)**. Datas em UTC no banco; regras de horário em `America/Sao_Paulo`.
- Todo endpoint recebe e devolve **classes DTO** (o plugin `@nestjs/swagger` gera o OpenAPI a partir delas). Depois de mudar o contrato: `npm run openapi` e commitar o `openapi.json`; no `rei`, `npm run api:types`.
- Validação de entrada com DTOs `class-validator` (ValidationPipe global com whitelist). Erros de regra de negócio → 422 com mensagem em pt-BR; transição inválida → 409.
- Unitários ao lado do código (`*.spec.ts`); e2e em `test/` (`*.e2e-spec.ts`).
- LGPD: nunca logar corpo de requisição, telefone ou endereço.
- Branch de trabalho: `master` (padrão deste repo; o `rei` usa `main`).
- Commits: Conventional Commits referenciando o CA, ex.: `feat(pedidos): recalcula total no servidor [CA-12]`.
