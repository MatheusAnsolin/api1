import { Module } from '@nestjs/common';
import { LojaModule } from '../loja/loja.module.js';
import { CardapioController } from './cardapio.controller.js';
import { CardapioService } from './cardapio.service.js';

@Module({
  imports: [LojaModule],
  controllers: [CardapioController],
  providers: [CardapioService],
  exports: [CardapioService],
})
export class CardapioModule {}
