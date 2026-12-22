import { BadRequestException, Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { normalizarCep } from './bairros.js';
import { BairroPublicoDto, ConsultaCepDto } from './cep.dto.js';
import { CepService } from './cep.service.js';

@ApiTags('entrega')
@Controller()
export class CepController {
  constructor(private readonly cep: CepService) {}

  /** Endereço do CEP e o bairro atendido correspondente (ADR 0010). */
  @Get('cep/:cep')
  consultar(@Param('cep') cep: string): Promise<ConsultaCepDto> {
    const normalizado = normalizarCep(cep);
    if (!normalizado) throw new BadRequestException('CEP deve ter 8 dígitos');
    return this.cep.consultar(normalizado);
  }

  /** Bairros atendidos e taxas (para a escolha manual no checkout). */
  @Get('bairros')
  bairros(): Promise<BairroPublicoDto[]> {
    return this.cep.bairrosAtendidos();
  }
}
