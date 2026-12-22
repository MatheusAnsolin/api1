import { Injectable, NotFoundException } from '@nestjs/common';
import { Relogio } from '../common/relogio.js';
import { normalizarCep } from '../cep/bairros.js';
import { Prisma } from '../generated/prisma/client.js';
import { LojaService } from '../loja/loja.service.js';
import { gerarPayloadPix } from '../pix/brcode.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  calcularItens,
  calcularTotais,
  validarPedidoMinimo,
  validarTroco,
  type AdicionalVigente,
  type ProdutoVigente,
} from './calculo.js';
import {
  descreverAbertura,
  diaLocal,
  gerarCodigo,
  gerarToken,
} from './codigo.js';
import { RegraNegocioException, type ErroRegra } from './erros.js';
import type {
  PedidoAcompanhamentoDto,
  CriarPedidoDto,
  PedidoCriadoDto,
} from './pedidos.dto.js';
import { normalizarTelefone } from './telefone.js';

const NOMES_MODALIDADE = { ENTREGA: 'entrega', RETIRADA: 'retirada' } as const;

@Injectable()
export class PedidosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loja: LojaService,
    private readonly relogio: Relogio,
  ) {}

  /** CA-12: valida e recalcula tudo no servidor; 422 com a lista de problemas. */
  async criar(dto: CriarPedidoDto): Promise<PedidoCriadoDto> {
    const agora = this.relogio.agora();
    const [funcionamento, config, produtos, adicionais, formas] =
      await Promise.all([
        this.loja.funcionamento(agora),
        this.loja.configuracao(),
        this.prisma.produto.findMany({
          where: { id: { in: dto.itens.map((i) => i.produtoId) } },
        }),
        this.prisma.adicional.findMany({
          where: {
            id: {
              in: dto.itens.flatMap((i) =>
                i.adicionais.map((a) => a.adicionalId),
              ),
            },
          },
        }),
        this.prisma.formaPagamentoModalidade.findMany({
          where: { modalidade: dto.modalidade, ativa: true },
        }),
      ]);

    // RN-15: loja fechada bloqueia antes de qualquer outra mensagem.
    if (!funcionamento.aberta) {
      throw new RegraNegocioException([
        {
          campo: 'loja',
          mensagem: funcionamento.proximaAbertura
            ? `Loja fechada. Abre ${descreverAbertura(agora, funcionamento.proximaAbertura)}`
            : 'Loja fechada no momento',
        },
      ]);
    }

    const erros: ErroRegra[] = [];

    // RN-30/31
    const nome = dto.cliente.nome.trim();
    if (nome.length < 2)
      erros.push({ campo: 'cliente.nome', mensagem: 'Informe seu nome' });
    const telefone = normalizarTelefone(dto.cliente.telefone);
    if (!telefone) {
      erros.push({
        campo: 'cliente.telefone',
        mensagem: 'WhatsApp inválido. Use DDD + número, ex.: (11) 98765-4321',
      });
    }

    // RN-03 a RN-07, RN-10
    const calculo = calcularItens(
      dto.itens,
      new Map(produtos.map((p): [number, ProdutoVigente] => [p.id, p])),
      new Map(adicionais.map((a): [number, AdicionalVigente] => [a.id, a])),
      config,
    );
    erros.push(...calculo.erros);
    const subtotal = calculo.itens.reduce((s, i) => s + i.subtotalCentavos, 0);

    // RN-12, RN-14, RN-19
    let taxaEntrega = 0;
    let endereco: Partial<Prisma.PedidoUncheckedCreateInput> = {};
    if (dto.modalidade === 'ENTREGA') {
      const e = dto.endereco;
      const cep = e ? normalizarCep(e.cep) : null;
      if (!e) {
        erros.push({
          campo: 'endereco',
          mensagem: 'Informe o endereço de entrega',
        });
      } else {
        if (!cep)
          erros.push({
            campo: 'endereco.cep',
            mensagem: 'CEP deve ter 8 dígitos',
          });
        if (!e.rua.trim())
          erros.push({ campo: 'endereco.rua', mensagem: 'Informe a rua' });
        if (!e.numero.trim()) {
          erros.push({
            campo: 'endereco.numero',
            mensagem: 'Informe o número',
          });
        }
        const bairro = await this.prisma.bairro.findFirst({
          where: { id: e.bairroId, ativo: true },
        });
        if (!bairro) {
          erros.push({
            campo: 'endereco.bairroId',
            mensagem: 'Não entregamos neste bairro',
          });
        } else {
          taxaEntrega = bairro.taxaCentavos;
          endereco = {
            bairroId: bairro.id,
            enderecoBairro: bairro.nome,
            enderecoCep: cep,
            enderecoRua: e.rua.trim(),
            enderecoNumero: e.numero.trim(),
            enderecoComplemento: e.complemento?.trim() || null,
            enderecoReferencia: e.referencia?.trim() || null,
          };
        }
      }
      if (calculo.erros.length === 0) {
        const minimo = validarPedidoMinimo(
          subtotal,
          config.pedidoMinimoEntregaCentavos,
        );
        if (minimo) erros.push(minimo);
      }
    }

    // RN-32: forma de pagamento permitida para a modalidade (e Pix configurado).
    const pixAgora = dto.formaPagamento === 'PIX_AGORA';
    const pixConfigurado =
      !!config.pixChave &&
      !!config.pixNomeRecebedor &&
      !!config.pixCidadeRecebedor;
    if (
      !formas.some((f) => f.forma === dto.formaPagamento) ||
      (pixAgora && !pixConfigurado)
    ) {
      erros.push({
        campo: 'formaPagamento',
        mensagem: `Forma de pagamento indisponível para ${NOMES_MODALIDADE[dto.modalidade]}`,
      });
    }

    // RN-13, RN-36
    const totais = calcularTotais(
      subtotal,
      taxaEntrega,
      pixAgora ? config.descontoPixBasisPoints : 0,
    );

    // RN-35
    const dinheiro = dto.formaPagamento === 'DINHEIRO_NO_RECEBIMENTO';
    if (dinheiro && calculo.erros.length === 0) {
      const troco = validarTroco(dto.trocoParaCentavos, totais.totalCentavos);
      if (troco) erros.push(troco);
    }

    if (erros.length > 0) throw new RegraNegocioException(erros);

    // RN-20, RN-24, RN-25
    const status = pixAgora ? 'AGUARDANDO_PAGAMENTO' : 'RECEBIDO';
    const pagamentoExpiraEm = pixAgora
      ? new Date(agora.getTime() + config.prazoPixMinutos * 60_000)
      : null;
    const token = gerarToken();
    const dia = diaLocal(agora);

    for (let tentativa = 0; ; tentativa++) {
      const codigo = gerarCodigo();
      const pixPayload = pixAgora
        ? gerarPayloadPix({
            chave: config.pixChave!,
            nomeRecebedor: config.pixNomeRecebedor!,
            cidadeRecebedor: config.pixCidadeRecebedor!,
            valorCentavos: totais.totalCentavos,
            txid: codigo, // RN-34
          })
        : null;
      try {
        await this.prisma.pedido.create({
          data: {
            codigo,
            dia,
            tokenAcompanhamento: token,
            status,
            modalidade: dto.modalidade,
            formaPagamento: dto.formaPagamento,
            trocoParaCentavos: dinheiro
              ? (dto.trocoParaCentavos ?? null)
              : null,
            clienteNome: nome,
            clienteTelefone: telefone!,
            ...endereco,
            ...totais,
            pixPayload,
            pagamentoExpiraEm,
            criadoEm: agora,
            itens: {
              create: calculo.itens.map(({ adicionais: ads, ...item }) => ({
                ...item,
                adicionais: { create: ads },
              })),
            },
            historico: {
              create: {
                de: null,
                para: status,
                autor: 'cliente',
                criadoEm: agora,
              },
            },
          },
        });
        return {
          codigo,
          token,
          status,
          ...totais,
          pixPayload,
          pagamentoExpiraEm: pagamentoExpiraEm?.toISOString() ?? null,
        };
      } catch (erro) {
        // Colisão do código no mesmo dia: tenta outro (9000 códigos por dia).
        const colisao =
          erro instanceof Prisma.PrismaClientKnownRequestError &&
          erro.code === 'P2002';
        if (!colisao || tentativa >= 9) throw erro;
      }
    }
  }

  /** CA-14: visão do cliente pelo token do link. */
  async acompanhar(token: string): Promise<PedidoAcompanhamentoDto> {
    const p = await this.prisma.pedido.findUnique({
      where: { tokenAcompanhamento: token },
      include: {
        itens: { include: { adicionais: true }, orderBy: { id: 'asc' } },
        historico: { orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }] },
      },
    });
    if (!p) throw new NotFoundException('Pedido não encontrado');

    const aguardando = p.status === 'AGUARDANDO_PAGAMENTO';
    return {
      codigo: p.codigo,
      status: p.status,
      modalidade: p.modalidade,
      formaPagamento: p.formaPagamento,
      trocoParaCentavos: p.trocoParaCentavos,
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
      pixPayload: aguardando ? p.pixPayload : null,
      pagamentoExpiraEm: aguardando
        ? (p.pagamentoExpiraEm?.toISOString() ?? null)
        : null,
      criadoEm: p.criadoEm.toISOString(),
      historico: p.historico.map((h) => ({
        status: h.para,
        em: h.criadoEm.toISOString(),
        motivo: h.motivo,
      })),
    };
  }
}
