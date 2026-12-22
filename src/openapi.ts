/**
 * Exporta o contrato OpenAPI para openapi.json (consumido pelo web para gerar os tipos).
 *   npm run openapi          -> regrava openapi.json
 *   npm run openapi:check    -> falha se o arquivo commitado estiver desatualizado
 * Roda sobre o build (dist/), porque o Nest precisa dos metadados de decorators.
 * Não conecta ao banco: o Prisma só abre conexão na primeira consulta.
 */
import './openapi-env.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildOpenApi } from './app.setup.js';

const destino = resolve(import.meta.dirname, '..', 'openapi.json');
// Captura avisos do gerador: um DTO com nome repetido faz um schema sobrescrever o outro
// em silêncio (aconteceu com AcompanhamentoDto). Isso deve quebrar o build, não só avisar.
const avisos: string[] = [];
const nada = () => undefined;
const app = await NestFactory.create(AppModule, {
  logger: {
    log: nada,
    error: nada,
    debug: nada,
    verbose: nada,
    warn: (m: unknown) => avisos.push(String(m)),
  },
});
const conteudo = JSON.stringify(buildOpenApi(app), null, 2) + '\n';
await app.close();

const duplicados = avisos.filter((m) => m.includes('Duplicate DTO'));
if (duplicados.length > 0) {
  console.error(`Contrato inválido:\n${duplicados.join('\n')}`);
  process.exit(1);
}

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
