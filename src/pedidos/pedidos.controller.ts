import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  AcompanhamentoDto,
  CriarPedidoDto,
  ErroRegraDto,
  PedidoCriadoDto,
} from './pedidos.dto.js';
import { PedidosService } from './pedidos.service.js';

@ApiTags('pedidos')
@Controller()
export class PedidosController {
  constructor(private readonly pedidos: PedidosService) {}

  /** Cria o pedido. Preços e totais são sempre recalculados no servidor (RN-10). */
  @Post('pedidos')
  @HttpCode(201)
  @ApiUnprocessableEntityResponse({
    type: ErroRegraDto,
    description: 'Regra de negócio violada',
  })
  criar(@Body() dto: CriarPedidoDto): Promise<PedidoCriadoDto> {
    return this.pedidos.criar(dto);
  }

  /** Acompanhamento do pedido pelo link do cliente (RN-22). */
  @Get('acompanhar/:token')
  @ApiNotFoundResponse({ description: 'Token inexistente' })
  acompanhar(@Param('token') token: string): Promise<AcompanhamentoDto> {
    return this.pedidos.acompanhar(token);
  }
}
