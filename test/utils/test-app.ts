import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import { AppModule } from '../../src/app.module.js';
import { setupApp } from '../../src/app.setup.js';
import { Relogio, RelogioFixo } from '../../src/common/relogio.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';

export interface TestApp {
  app: INestApplication<App>;
  prisma: PrismaService;
  relogio: RelogioFixo;
  http: App;
}

/** Terça 22/12/2026 19:00 em São Paulo: loja aberta pelo horário do seed (14h–22h). */
export const AGORA_PADRAO = '2026-12-22T19:00:00-03:00';

/** Sobe a aplicação completa contra o Postgres de teste, com relógio controlável. */
export async function createTestApp(
  agora: string = AGORA_PADRAO,
): Promise<TestApp> {
  const relogio = new RelogioFixo(agora);
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Relogio)
    .useValue(relogio)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  setupApp(app);
  await app.init();
  return {
    app,
    prisma: app.get(PrismaService),
    relogio,
    http: app.getHttpServer(),
  };
}
