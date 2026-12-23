import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { RegraNegocioException } from '../../pedidos/erros.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  AdicionalAdminDto,
  AtualizarAdicionalDto,
  AtualizarCategoriaDto,
  AtualizarProdutoDto,
  CategoriaAdminDto,
  ProdutoAdminDto,
  SalvarAdicionalDto,
  SalvarCategoriaDto,
  SalvarProdutoDto,
  TipoAdicionalDto,
} from './admin-cardapio.dto.js';
import { precoPermitido, validarNovaOrdem } from './regras-cardapio.js';

const ORDEM = [{ ordem: 'asc' as const }, { id: 'asc' as const }];
const JA_VENDIDO = 'Já foi vendido: desative em vez de excluir';

/** Copia os campos do DTO (instância de classe) para um objeto simples, aceito pelo Prisma. */
function campos<T extends object>(dto: T): { [K in keyof T]: T[K] } {
  return Object.assign({}, dto);
}

/** Nome repetido (índice único) → 409 legível; demais erros seguem. */
function nomeDuplicado(erro: unknown, oQue: string): never {
  if (
    erro instanceof Prisma.PrismaClientKnownRequestError &&
    erro.code === 'P2002'
  ) {
    throw new ConflictException(`Já existe ${oQue} com esse nome`);
  }
  throw erro;
}

/**
 * CRUD do cardápio no painel (CA-33, ADR 0012). O pedido guarda nome e preço congelados,
 * então editar aqui nunca reescreve pedidos (RN-11).
 */
@Injectable()
export class AdminCardapioService {
  constructor(private readonly prisma: PrismaService) {}

  // ───────────── Categorias ─────────────

  async listarCategorias(): Promise<CategoriaAdminDto[]> {
    const categorias = await this.prisma.categoria.findMany({
      orderBy: ORDEM,
      include: { _count: { select: { produtos: true } } },
    });
    return categorias.map(({ _count, ...c }) => ({
      ...c,
      totalProdutos: _count.produtos,
    }));
  }

  async criarCategoria(dto: SalvarCategoriaDto): Promise<CategoriaAdminDto> {
    const ordem = await this.proximaOrdemCategoria();
    const c = await this.prisma.categoria
      .create({ data: { ...campos(dto), ordem } })
      .catch((e: unknown) => nomeDuplicado(e, 'uma categoria'));
    return { ...c, totalProdutos: 0 };
  }

  async atualizarCategoria(
    id: number,
    dto: AtualizarCategoriaDto,
  ): Promise<CategoriaAdminDto> {
    await this.categoriaOu404(id);
    await this.prisma.categoria
      .update({ where: { id }, data: dto })
      .catch((e: unknown) => nomeDuplicado(e, 'uma categoria'));
    return this.categoriaOu404(id);
  }

  async excluirCategoria(id: number): Promise<void> {
    const c = await this.categoriaOu404(id);
    if (c.totalProdutos > 0) {
      throw new ConflictException(
        'A categoria tem produtos: mova ou exclua os produtos antes',
      );
    }
    await this.prisma.categoria.delete({ where: { id } });
  }

  async ordenarCategorias(ids: number[]): Promise<CategoriaAdminDto[]> {
    const atuais = await this.prisma.categoria.findMany({
      select: { id: true },
    });
    this.exigirOrdem(
      atuais.map((c) => c.id),
      ids,
    );
    await this.prisma.$transaction(
      ids.map((id, ordem) =>
        this.prisma.categoria.update({ where: { id }, data: { ordem } }),
      ),
    );
    return this.listarCategorias();
  }

  // ───────────── Produtos ─────────────

  async listarProdutos(categoriaId?: number): Promise<ProdutoAdminDto[]> {
    const produtos = await this.prisma.produto.findMany({
      where: categoriaId === undefined ? {} : { categoriaId },
      orderBy: [{ categoria: { ordem: 'asc' } }, ...ORDEM],
      include: { _count: { select: { itens: true } } },
    });
    return produtos.map((p) => this.produtoDto(p));
  }

  async criarProduto(dto: SalvarProdutoDto): Promise<ProdutoAdminDto> {
    await this.exigirCategoria(dto.categoriaId);
    const ordem = await this.proximaOrdemProduto(dto.categoriaId);
    const p = await this.prisma.produto
      .create({
        data: { ...campos(dto), ordem },
        include: { _count: { select: { itens: true } } },
      })
      .catch((e: unknown) => nomeDuplicado(e, 'um produto'));
    return this.produtoDto(p);
  }

  async atualizarProduto(
    id: number,
    dto: AtualizarProdutoDto,
  ): Promise<ProdutoAdminDto> {
    const atual = await this.produtoOu404(id);
    const data: Prisma.ProdutoUncheckedUpdateInput = campos(dto);
    if (
      dto.categoriaId !== undefined &&
      dto.categoriaId !== atual.categoriaId
    ) {
      await this.exigirCategoria(dto.categoriaId);
      // Mudou de categoria: entra no fim da nova.
      data.ordem = await this.proximaOrdemProduto(dto.categoriaId);
    }
    await this.prisma.produto
      .update({ where: { id }, data })
      .catch((e: unknown) => nomeDuplicado(e, 'um produto'));
    return this.produtoOu404(id);
  }

  async excluirProduto(id: number): Promise<void> {
    const p = await this.produtoOu404(id);
    if (p.vendido) throw new ConflictException(JA_VENDIDO);
    await this.prisma.produto.delete({ where: { id } });
  }

  /** Reordena os produtos de UMA categoria. */
  async ordenarProdutos(ids: number[]): Promise<ProdutoAdminDto[]> {
    const primeiro = await this.produtoOu404(ids[0]);
    const doGrupo = await this.prisma.produto.findMany({
      where: { categoriaId: primeiro.categoriaId },
      select: { id: true },
    });
    this.exigirOrdem(
      doGrupo.map((p) => p.id),
      ids,
    );
    await this.prisma.$transaction(
      ids.map((id, ordem) =>
        this.prisma.produto.update({ where: { id }, data: { ordem } }),
      ),
    );
    return this.listarProdutos(primeiro.categoriaId);
  }

  // ───────────── Adicionais (calda, extra, acompanhamento) ─────────────

  async listarAdicionais(
    tipo?: TipoAdicionalDto,
  ): Promise<AdicionalAdminDto[]> {
    const [adicionais, vendidos] = await Promise.all([
      this.prisma.adicional.findMany({
        where: tipo === undefined ? {} : { tipo },
        orderBy: [{ tipo: 'asc' }, ...ORDEM],
      }),
      this.idsDeAdicionaisVendidos(),
    ]);
    return adicionais.map((a) => ({ ...a, vendido: vendidos.has(a.id) }));
  }

  async criarAdicional(dto: SalvarAdicionalDto): Promise<AdicionalAdminDto> {
    const precoCentavos = dto.precoCentavos ?? 0;
    this.exigirPreco(dto.tipo, precoCentavos);
    const ultimo = await this.prisma.adicional.aggregate({
      where: { tipo: dto.tipo },
      _max: { ordem: true },
    });
    const a = await this.prisma.adicional
      .create({
        data: {
          ...campos(dto),
          precoCentavos,
          ordem: (ultimo._max.ordem ?? -1) + 1,
        },
      })
      .catch((e: unknown) => nomeDuplicado(e, 'um item desse tipo'));
    return { ...a, vendido: false };
  }

  async atualizarAdicional(
    id: number,
    dto: AtualizarAdicionalDto,
  ): Promise<AdicionalAdminDto> {
    const atual = await this.adicionalOu404(id);
    if (dto.precoCentavos !== undefined) {
      this.exigirPreco(atual.tipo, dto.precoCentavos);
    }
    await this.prisma.adicional
      .update({ where: { id }, data: dto })
      .catch((e: unknown) => nomeDuplicado(e, 'um item desse tipo'));
    return this.adicionalOu404(id);
  }

  async excluirAdicional(id: number): Promise<void> {
    const a = await this.adicionalOu404(id);
    if (a.vendido) throw new ConflictException(JA_VENDIDO);
    await this.prisma.adicional.delete({ where: { id } });
  }

  /** Reordena os adicionais de UM tipo. */
  async ordenarAdicionais(ids: number[]): Promise<AdicionalAdminDto[]> {
    const primeiro = await this.adicionalOu404(ids[0]);
    const doGrupo = await this.prisma.adicional.findMany({
      where: { tipo: primeiro.tipo },
      select: { id: true },
    });
    this.exigirOrdem(
      doGrupo.map((a) => a.id),
      ids,
    );
    await this.prisma.$transaction(
      ids.map((id, ordem) =>
        this.prisma.adicional.update({ where: { id }, data: { ordem } }),
      ),
    );
    return this.listarAdicionais(primeiro.tipo);
  }

  // ───────────── Apoio ─────────────

  private async categoriaOu404(id: number): Promise<CategoriaAdminDto> {
    const c = await this.prisma.categoria.findUnique({
      where: { id },
      include: { _count: { select: { produtos: true } } },
    });
    if (!c) throw new NotFoundException('Categoria não encontrada');
    const { _count, ...resto } = c;
    return { ...resto, totalProdutos: _count.produtos };
  }

  private async produtoOu404(id: number): Promise<ProdutoAdminDto> {
    const p = await this.prisma.produto.findUnique({
      where: { id },
      include: { _count: { select: { itens: true } } },
    });
    if (!p) throw new NotFoundException('Produto não encontrado');
    return this.produtoDto(p);
  }

  private async adicionalOu404(id: number): Promise<AdicionalAdminDto> {
    const a = await this.prisma.adicional.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('Item não encontrado');
    const vendido =
      (await this.prisma.itemAdicional.count({ where: { adicionalId: id } })) >
      0;
    return { ...a, vendido };
  }

  private produtoDto(
    p: Prisma.ProdutoGetPayload<{
      include: { _count: { select: { itens: true } } };
    }>,
  ): ProdutoAdminDto {
    return {
      id: p.id,
      categoriaId: p.categoriaId,
      nome: p.nome,
      descricao: p.descricao,
      precoCentavos: p.precoCentavos,
      limiteAcompanhamentos: p.limiteAcompanhamentos,
      imagemUrl: p.imagemUrl,
      ordem: p.ordem,
      ativo: p.ativo,
      vendido: p._count.itens > 0,
    };
  }

  private async idsDeAdicionaisVendidos(): Promise<Set<number>> {
    const grupos = await this.prisma.itemAdicional.groupBy({
      by: ['adicionalId'],
      where: { adicionalId: { not: null } },
    });
    return new Set(grupos.map((g) => g.adicionalId!));
  }

  private async exigirCategoria(id: number): Promise<void> {
    const existe = await this.prisma.categoria.count({ where: { id } });
    if (!existe) {
      throw new RegraNegocioException([
        { campo: 'categoriaId', mensagem: 'Categoria não encontrada' },
      ]);
    }
  }

  private exigirPreco(tipo: TipoAdicionalDto, precoCentavos: number): void {
    if (!precoPermitido(tipo, precoCentavos)) {
      throw new RegraNegocioException([
        {
          campo: 'precoCentavos',
          mensagem: 'Calda e acompanhamento são grátis: o preço deve ser 0',
        },
      ]);
    }
  }

  private exigirOrdem(idsDoGrupo: number[], ids: number[]): void {
    const erro = validarNovaOrdem(idsDoGrupo, ids);
    if (erro)
      throw new RegraNegocioException([{ campo: 'ids', mensagem: erro }]);
  }

  private async proximaOrdemCategoria(): Promise<number> {
    const r = await this.prisma.categoria.aggregate({ _max: { ordem: true } });
    return (r._max.ordem ?? -1) + 1;
  }

  private async proximaOrdemProduto(categoriaId: number): Promise<number> {
    const r = await this.prisma.produto.aggregate({
      where: { categoriaId },
      _max: { ordem: true },
    });
    return (r._max.ordem ?? -1) + 1;
  }
}
