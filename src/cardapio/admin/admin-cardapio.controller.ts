import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { ErroRegraDto } from '../../pedidos/pedidos.dto.js';
import {
  AdicionalAdminDto,
  AtualizarAdicionalDto,
  AtualizarCategoriaDto,
  AtualizarProdutoDto,
  CategoriaAdminDto,
  FiltroAdicionaisDto,
  FiltroProdutosDto,
  NovaOrdemDto,
  ProdutoAdminDto,
  SalvarAdicionalDto,
  SalvarCategoriaDto,
  SalvarProdutoDto,
} from './admin-cardapio.dto.js';
import { AdminCardapioService } from './admin-cardapio.service.js';

// As rotas `ordem` são declaradas antes das com `:id`, e usam outro método (PUT), sem ambiguidade.

@ApiTags('loja (admin) · cardápio')
@Controller('admin/categorias')
export class AdminCategoriasController {
  constructor(private readonly cardapio: AdminCardapioService) {}

  /** Todas as categorias, inclusive as inativas, na ordem de exibição. */
  @Get()
  listar(): Promise<CategoriaAdminDto[]> {
    return this.cardapio.listarCategorias();
  }

  @Post()
  @ApiConflictResponse({ description: 'Nome repetido' })
  criar(@Body() dto: SalvarCategoriaDto): Promise<CategoriaAdminDto> {
    return this.cardapio.criarCategoria(dto);
  }

  @Put('ordem')
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  ordenar(@Body() dto: NovaOrdemDto): Promise<CategoriaAdminDto[]> {
    return this.cardapio.ordenarCategorias(dto.ids);
  }

  @Patch(':id')
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Nome repetido' })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarCategoriaDto,
  ): Promise<CategoriaAdminDto> {
    return this.cardapio.atualizarCategoria(id, dto);
  }

  /** Só categoria vazia. */
  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'A categoria tem produtos' })
  excluir(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.cardapio.excluirCategoria(id);
  }
}

@ApiTags('loja (admin) · cardápio')
@Controller('admin/produtos')
export class AdminProdutosController {
  constructor(private readonly cardapio: AdminCardapioService) {}

  /** Todos os produtos (inclusive inativos), por categoria e ordem. */
  @Get()
  listar(@Query() filtro: FiltroProdutosDto): Promise<ProdutoAdminDto[]> {
    return this.cardapio.listarProdutos(filtro.categoriaId);
  }

  @Post()
  @ApiConflictResponse({ description: 'Nome repetido' })
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  criar(@Body() dto: SalvarProdutoDto): Promise<ProdutoAdminDto> {
    return this.cardapio.criarProduto(dto);
  }

  /** Nova ordem dos produtos de uma categoria (todos eles). */
  @Put('ordem')
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  ordenar(@Body() dto: NovaOrdemDto): Promise<ProdutoAdminDto[]> {
    return this.cardapio.ordenarProdutos(dto.ids);
  }

  /** Atualização parcial. Mudar o preço não altera pedidos já feitos (RN-11). */
  @Patch(':id')
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Nome repetido' })
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarProdutoDto,
  ): Promise<ProdutoAdminDto> {
    return this.cardapio.atualizarProduto(id, dto);
  }

  /** Só produto nunca vendido; os demais se desativam. */
  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Já foi vendido' })
  excluir(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.cardapio.excluirProduto(id);
  }
}

@ApiTags('loja (admin) · cardápio')
@Controller('admin/adicionais')
export class AdminAdicionaisController {
  constructor(private readonly cardapio: AdminCardapioService) {}

  /** Caldas, extras e acompanhamentos (inclusive inativos), por tipo e ordem. */
  @Get()
  listar(@Query() filtro: FiltroAdicionaisDto): Promise<AdicionalAdminDto[]> {
    return this.cardapio.listarAdicionais(filtro.tipo);
  }

  @Post()
  @ApiConflictResponse({ description: 'Nome repetido no mesmo tipo' })
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  criar(@Body() dto: SalvarAdicionalDto): Promise<AdicionalAdminDto> {
    return this.cardapio.criarAdicional(dto);
  }

  /** Nova ordem dos itens de um tipo (todos eles). */
  @Put('ordem')
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  ordenar(@Body() dto: NovaOrdemDto): Promise<AdicionalAdminDto[]> {
    return this.cardapio.ordenarAdicionais(dto.ids);
  }

  @Patch(':id')
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Nome repetido no mesmo tipo' })
  @ApiUnprocessableEntityResponse({ type: ErroRegraDto })
  atualizar(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AtualizarAdicionalDto,
  ): Promise<AdicionalAdminDto> {
    return this.cardapio.atualizarAdicional(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Já foi vendido' })
  excluir(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.cardapio.excluirAdicional(id);
  }
}
