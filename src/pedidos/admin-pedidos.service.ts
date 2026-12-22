import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Relogio } from '../common/relogio.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { FiltroPedidosDto, PedidoAdminDto } from './admin-pedidos.dto.js';
import { STATUS_PEDIDO, type StatusPedidoDto } from './pedidos.dto.js';
import {
  proximosStatus,
  STATUS_FINAIS,
  validarTransicao,
} from './transicoes.js';

const INCLUIR = {
  itens: { include: { adicionais: true }, orderBy: { id: 'asc' } },
  historico: { orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.PedidoInclude;

type PedidoCompleto = Prisma.PedidoGetPayload<{ include: typeof INCLUIR }>;

const EM_ANDAMENTO = STATUS_PEDIDO.filter((s) => !STATUS_FINAIS.includes(s));

@Injectable()
export class AdminPedidosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly relogio: Relogio,
  ) {}

  /** Fila da loja (CA-31): mais antigos primeiro. */
  async listar(filtro: FiltroPedidosDto): Promise<PedidoAdminDto[]> {
    const status = filtro.status?.length ? filtro.status : EM_ANDAMENTO;
    const pedidos = await this.prisma.pedido.findMany({
      where: { status: { in: status } },
      include: INCLUIR,
      orderBy: { criadoEm: 'asc' },
      take: 200,
    });
    return pedidos.map(paraDto);
  }

  async detalhe(id: string): Promise<PedidoAdminDto> {
    return paraDto(await this.buscar(id));
  }

  /** RN-20/21/24/26: muda o status de forma atômica e registra o histórico. */
  async mudarStatus(
    id: string,
    para: StatusPedidoDto,
    motivo: string | undefined,
    autor: string,
  ): Promise<PedidoAdminDto> {
    const pedido = await this.buscar(id);
    const problema = validarTransicao(
      pedido.status,
      para,
      pedido.modalidade,
      motivo,
    );
    if (problema === 'TRANSICAO_INVALIDA') {
      throw new ConflictException(
        `Transição inválida: ${pedido.status} → ${para}`,
      );
    }
    if (problema === 'MOTIVO_OBRIGATORIO') {
      throw new UnprocessableEntityException({
        statusCode: 422,
        error: 'Unprocessable Entity',
        message: 'Informe o motivo',
        erros: [{ campo: 'motivo', mensagem: 'Informe o motivo' }],
      });
    }

    const agora = this.relogio.agora();
    await this.prisma.$transaction(async (tx) => {
      // Só muda se ninguém mudou antes (duas abas do painel, ou a expiração automática).
      const { count } = await tx.pedido.updateMany({
        where: { id, status: pedido.status },
        data: { status: para },
      });
      if (count === 0) {
        throw new ConflictException(
          'O pedido mudou de status. Atualize a tela',
        );
      }
      await tx.historicoStatus.create({
        data: {
          pedidoId: id,
          de: pedido.status,
          para,
          motivo: motivo?.trim() || null,
          autor,
          criadoEm: agora,
        },
      });
    });
    return this.detalhe(id);
  }

  /**
   * CA-32 / RN-25: pedidos aguardando pagamento além do prazo viram EXPIRADO.
   * Idempotente: rodar duas vezes não duplica histórico. Retorna quantos expiraram.
   */
  async expirarVencidos(agora = this.relogio.agora()): Promise<number> {
    const vencidos = await this.prisma.pedido.findMany({
      where: {
        status: 'AGUARDANDO_PAGAMENTO',
        pagamentoExpiraEm: { lte: agora },
      },
      select: { id: true },
    });
    let expirados = 0;
    for (const { id } of vencidos) {
      await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.pedido.updateMany({
          where: { id, status: 'AGUARDANDO_PAGAMENTO' },
          data: { status: 'EXPIRADO' },
        });
        if (count === 0) return; // confirmado ou cancelado no meio do caminho
        await tx.historicoStatus.create({
          data: {
            pedidoId: id,
            de: 'AGUARDANDO_PAGAMENTO',
            para: 'EXPIRADO',
            motivo: 'Pagamento Pix não confirmado no prazo',
            autor: 'sistema',
            criadoEm: agora,
          },
        });
        expirados++;
      });
    }
    return expirados;
  }

  private async buscar(id: string): Promise<PedidoCompleto> {
    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const pedido = uuid.test(id)
      ? await this.prisma.pedido.findUnique({ where: { id }, include: INCLUIR })
      : null;
    if (!pedido) throw new NotFoundException('Pedido não encontrado');
    return pedido;
  }
}

function paraDto(p: PedidoCompleto): PedidoAdminDto {
  return {
    id: p.id,
    codigo: p.codigo,
    status: p.status,
    proximos: proximosStatus(p.status, p.modalidade),
    modalidade: p.modalidade,
    formaPagamento: p.formaPagamento,
    trocoParaCentavos: p.trocoParaCentavos,
    cliente: { nome: p.clienteNome, telefone: p.clienteTelefone },
    endereco:
      p.modalidade === 'ENTREGA'
        ? {
            cep: p.enderecoCep,
            rua: p.enderecoRua,
            numero: p.enderecoNumero,
            complemento: p.enderecoComplemento,
            bairro: p.enderecoBairro,
            referencia: p.enderecoReferencia,
          }
        : null,
    itens: p.itens.map((i) => ({
      produtoNome: i.produtoNome,
      quantidade: i.quantidade,
      precoUnitarioCentavos: i.precoUnitarioCentavos,
      subtotalCentavos: i.subtotalCentavos,
      observacao: i.observacao,
      adicionais: i.adicionais.map((a) => ({
        tipo: a.tipo,
        nome: a.nome,
        quantidade: a.quantidade,
        precoCentavos: a.precoCentavos,
      })),
    })),
    subtotalCentavos: p.subtotalCentavos,
    descontoCentavos: p.descontoCentavos,
    taxaEntregaCentavos: p.taxaEntregaCentavos,
    totalCentavos: p.totalCentavos,
    pagamentoExpiraEm: p.pagamentoExpiraEm?.toISOString() ?? null,
    criadoEm: p.criadoEm.toISOString(),
    historico: p.historico.map((h) => ({
      de: h.de,
      para: h.para,
      motivo: h.motivo,
      autor: h.autor,
      em: h.criadoEm.toISOString(),
    })),
  };
}
