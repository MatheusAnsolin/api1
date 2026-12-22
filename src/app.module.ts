import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerModule } from 'nestjs-pino';
import { validateEnv, type Env } from './config/env.js';
import { HealthController } from './health/health.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { CardapioModule } from './cardapio/cardapio.module.js';
import { CepModule } from './cep/cep.module.js';
import { PedidosModule } from './pedidos/pedidos.module.js';
import { CommonModule } from './common/common.module.js';
import { LojaModule } from './loja/loja.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      cache: true,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        pinoHttp: {
          level: config.get('LOG_LEVEL', { infer: true }),
          genReqId: (req, res) => {
            const id =
              (req.headers['x-request-id'] as string | undefined) ??
              randomUUID();
            res.setHeader('x-request-id', id);
            return id;
          },
          // Health checks do monitor não poluem o log.
          autoLogging: {
            ignore: (req) => req.url?.startsWith('/health') ?? false,
          },
          // LGPD: registra só o essencial; nunca corpo, cabeçalhos ou query (podem ter telefone/endereço).
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              id: req.id,
              method: req.method,
              path: req.url.split('?')[0],
            }),
            res: (res: { statusCode: number }) => ({
              statusCode: res.statusCode,
            }),
          },
          transport:
            config.get('NODE_ENV', { infer: true }) === 'development'
              ? { target: 'pino-pretty', options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
    PrismaModule,
    CommonModule,
    LojaModule,
    CardapioModule,
    CepModule,
    PedidosModule,
    AuthModule,
    // Rotinas agendadas (expiração do Pix, CA-32). Desligadas nos testes, que chamam a
    // rotina diretamente com relógio controlado.
    ...(process.env.NODE_ENV === 'test' ? [] : [ScheduleModule.forRoot()]),
  ],
  controllers: [HealthController],
})
export class AppModule {}
