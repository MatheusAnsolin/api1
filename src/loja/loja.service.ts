import { Injectable } from '@nestjs/common';
import { Relogio } from '../common/relogio.js';
import type { ConfiguracaoLoja } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  calcularFuncionamento,
  type StatusFuncionamento,
} from './funcionamento.js';

@Injectable()
export class LojaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly relogio: Relogio,
  ) {}

  /** Configuração única da loja (criada pelo seed; id = 1). */
  configuracao(): Promise<ConfiguracaoLoja> {
    return this.prisma.configuracaoLoja.findUniqueOrThrow({ where: { id: 1 } });
  }

  async funcionamento(
    agora = this.relogio.agora(),
  ): Promise<StatusFuncionamento & { nomeLoja: string }> {
    const [config, faixas] = await Promise.all([
      this.configuracao(),
      this.prisma.horarioFuncionamento.findMany(),
    ]);
    return {
      nomeLoja: config.nomeLoja,
      ...calcularFuncionamento(agora, faixas, config.fechadaManualmente),
    };
  }
}
