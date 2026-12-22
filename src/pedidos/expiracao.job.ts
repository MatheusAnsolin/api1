import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AdminPedidosService } from './admin-pedidos.service.js';

/** CA-32: a cada minuto, expira os Pix não confirmados no prazo (RN-25). */
@Injectable()
export class ExpiracaoJob {
  private readonly logger = new Logger(ExpiracaoJob.name);
  private rodando = false;

  constructor(private readonly pedidos: AdminPedidosService) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'expirar-pix' })
  async executar(): Promise<void> {
    if (this.rodando) return; // não sobrepõe execuções lentas
    this.rodando = true;
    try {
      const n = await this.pedidos.expirarVencidos();
      if (n > 0)
        this.logger.log(`${n} pedido(s) expirado(s) por falta de pagamento`);
    } catch (erro) {
      this.logger.error(`Falha ao expirar pedidos: ${(erro as Error).message}`);
    } finally {
      this.rodando = false;
    }
  }
}
