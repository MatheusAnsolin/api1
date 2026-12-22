import { Module } from '@nestjs/common';
import { LojaModule } from '../loja/loja.module.js';
import { CepController } from './cep.controller.js';
import { CepService } from './cep.service.js';
import { ViaCepClient } from './viacep.client.js';

@Module({
  imports: [LojaModule],
  controllers: [CepController],
  providers: [CepService, ViaCepClient],
  exports: [CepService],
})
export class CepModule {}
