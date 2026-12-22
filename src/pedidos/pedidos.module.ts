import { Module } from '@nestjs/common';
import { LojaModule } from '../loja/loja.module.js';
import { AdminPedidosController } from './admin-pedidos.controller.js';
import { AdminPedidosService } from './admin-pedidos.service.js';
import { ExpiracaoJob } from './expiracao.job.js';
import { PedidosController } from './pedidos.controller.js';
import { PedidosService } from './pedidos.service.js';

@Module({
  imports: [LojaModule],
  controllers: [PedidosController, AdminPedidosController],
  providers: [PedidosService, AdminPedidosService, ExpiracaoJob],
  exports: [PedidosService, AdminPedidosService],
})
export class PedidosModule {}
