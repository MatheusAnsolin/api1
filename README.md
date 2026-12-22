# Rei do Açaí: API

API de pedidos da loja Rei do Açaí (NestJS 12 + Prisma 7 + PostgreSQL 17).
O front-end está em [`MatheusAnsolin/rei`](https://github.com/MatheusAnsolin/rei), onde também ficam a documentação de produto, as decisões (ADRs) e o progresso.

## Rodando localmente

Pré-requisitos: Node 22.12+ (24 recomendado) e Docker.

```bash
npm run setup     # dependências, .env, Postgres (porta 5433) e migrations
npm run dev       # API em http://localhost:3000 (Swagger em /docs)
npm run verify    # lint + testes + e2e + build
```

API completa em container: `docker compose --profile full up -d --build --wait`.

O código do protótipo anterior (Express) está preservado na tag `legado-2025`.
