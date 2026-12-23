import { Module } from '@nestjs/common';
import { LojaModule } from '../loja/loja.module.js';
import {
  AdminAdicionaisController,
  AdminCategoriasController,
  AdminProdutosController,
} from './admin/admin-cardapio.controller.js';
import { AdminCardapioService } from './admin/admin-cardapio.service.js';
import { CardapioController } from './cardapio.controller.js';
import { CardapioService } from './cardapio.service.js';

@Module({
  imports: [LojaModule],
  controllers: [
    CardapioController,
    AdminCategoriasController,
    AdminProdutosController,
    AdminAdicionaisController,
  ],
  providers: [CardapioService, AdminCardapioService],
  exports: [CardapioService],
})
export class CardapioModule {}
