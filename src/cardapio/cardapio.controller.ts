import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CardapioDto } from './cardapio.dto.js';
import { CardapioService } from './cardapio.service.js';

@ApiTags('cardápio')
@Controller('cardapio')
export class CardapioController {
  constructor(private readonly cardapio: CardapioService) {}

  /** Cardápio público com as regras de montagem vigentes. */
  @Get()
  publico(): Promise<CardapioDto> {
    return this.cardapio.publico();
  }
}
