import { Module } from '@nestjs/common';
import { LojaController } from './loja.controller.js';
import { LojaService } from './loja.service.js';

@Module({
  controllers: [LojaController],
  providers: [LojaService],
  exports: [LojaService],
})
export class LojaModule {}
