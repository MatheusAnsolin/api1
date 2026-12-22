/**
 * Exporta o contrato OpenAPI para openapi.json (consumido pelo web para gerar os tipos).
 *   npm run openapi          -> regrava openapi.json
 *   npm run openapi:check    -> falha se o arquivo commitado estiver desatualizado
 * Roda sobre o build (dist/), porque o Nest precisa dos metadados de decorators.
 * Não conecta ao banco: o Prisma só abre conexão na primeira consulta.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApi } from './app.setup.js';

process.env.DATABASE_URL ??= 'postgresql://openapi:openapi@localhost:1/openapi';
process.env.LOG_LEVEL = 'silent';

const destino = resolve(import.meta.dirname, '..', 'openapi.json');
const app = await NestFactory.create(AppModule, { logger: false });
const conteudo = JSON.stringify(buildOpenApi(app), null, 2) + '\n';
await app.close();

if (process.argv.includes('--check')) {
  const atual = readFileSync(destino, 'utf8').replace(/\r\n/g, '\n');
  if (atual !== conteudo) {
    console.error(
      'openapi.json desatualizado: rode `npm run openapi` e commite o resultado.',
    );
    process.exit(1);
  }
  console.log('openapi.json em dia');
} else {
  writeFileSync(destino, conteudo);
  console.log(`openapi.json gravado em ${destino}`);
}
