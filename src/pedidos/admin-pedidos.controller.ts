import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { RequisicaoComSessao } from '../auth/sessao.js';
import {
  FiltroPedidosDto,
  MudarStatusDto,
  PedidoAdminDto,
} from './admin-pedidos.dto.js';
import { AdminPedidosService } from './admin-pedidos.service.js';
import { ErroRegraDto } from './pedidos.dto.js';

@ApiTags('loja (admin)')
@Controller('admin/pedidos')
export class AdminPedidosController {
  constructor(private readonly pedidos: AdminPedidosService) {}

  /** Fila de pedidos (padrão: os em andamento), mais antigos primeiro. */
  @Get()
  listar(@Query() filtro: FiltroPedidosDto): Promise<PedidoAdminDto[]> {
    return this.pedidos.listar(filtro);
  }

  @Get(':id')
  @ApiNotFoundResponse()
  detalhe(@Param('id') id: string): Promise<PedidoAdminDto> {
    return this.pedidos.detalhe(id);
  }

  /** Aceitar, recusar, avançar, confirmar pagamento (para RECEBIDO) ou cancelar. */
  @Post(':id/status')
  @HttpCode(200)
  @ApiNotFoundResponse()
  @ApiConflictResponse({
    description: 'Transição inválida ou pedido alterado por outra pessoa',
  })
  @ApiUnprocessableEntityResponse({
    type: ErroRegraDto,
    description: 'Motivo obrigatório',
  })
  mudarStatus(
    @Param('id') id: string,
    @Body() dto: MudarStatusDto,
    @Req() req: RequisicaoComSessao,
  ): Promise<PedidoAdminDto> {
    return this.pedidos.mudarStatus(
      id,
      dto.para,
      dto.motivo,
      req.usuario!.email,
    );
  }
}
