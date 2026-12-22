import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
} from '@nestjs/swagger';
import type { Env } from './config/env.js';

/** Configuração comum à aplicação real e aos testes e2e. */
export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // Não anunciar o framework no cabeçalho X-Powered-By.
  (app.getHttpAdapter().getInstance() as { disable(k: string): void }).disable(
    'x-powered-by',
  );
  app.enableCors({
    origin: config.get('CORS_ORIGIN', { infer: true }),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
}

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const doc = new DocumentBuilder()
    .setTitle('Rei do Açaí API')
    .setDescription('API de pedidos da loja. Valores monetários em centavos.')
    .setVersion('1.0.0')
    .build();
  return SwaggerModule.createDocument(app, doc);
}
