import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { LojaStatusDto } from './loja.dto.js';
import { LojaService } from './loja.service.js';

@ApiTags('loja')
@Controller('loja')
export class LojaController {
  constructor(private readonly loja: LojaService) {}

  /** Loja aberta ou fechada agora e o próximo horário de abertura (RN-15). */
  @Get('status')
  async status(): Promise<LojaStatusDto> {
    const s = await this.loja.funcionamento();
    return {
      nomeLoja: s.nomeLoja,
      aberta: s.aberta,
      motivo: s.motivo,
      proximaAbertura: s.proximaAbertura?.toISOString() ?? null,
      fechaEm: s.fechaEm?.toISOString() ?? null,
    };
  }
}
