/**
 * Ambiente mínimo para exportar o OpenAPI sem banco nem .env (ex.: no CI).
 * Precisa ser o PRIMEIRO import de openapi.ts: em ESM os imports são avaliados antes
 * do corpo do módulo, e o ConfigModule valida o ambiente no momento do import.
 */
process.env.DATABASE_URL ??= 'postgresql://openapi:openapi@localhost:1/openapi';
process.env.LOG_LEVEL = 'silent';
