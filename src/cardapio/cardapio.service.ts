import { Injectable } from '@nestjs/common';
import { LojaService } from '../loja/loja.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CardapioDto } from './cardapio.dto.js';

@Injectable()
export class CardapioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly loja: LojaService,
  ) {}

  /** Cardápio público: só itens ativos, ordenados; categorias sem produto ativo são omitidas (RN-01, RN-02, RN-08). */
  async publico(): Promise<CardapioDto> {
    const ordem = [{ ordem: 'asc' as const }, { nome: 'asc' as const }];
    const [categorias, adicionais, config] = await Promise.all([
      this.prisma.categoria.findMany({
        where: { ativo: true },
        orderBy: ordem,
        include: { produtos: { where: { ativo: true }, orderBy: ordem } },
      }),
      this.prisma.adicional.findMany({
        where: { ativo: true },
        orderBy: ordem,
      }),
      this.loja.configuracao(),
    ]);

    return {
      categorias: categorias
        .filter((c) => c.produtos.length > 0)
        .map((c) => ({
          id: c.id,
          nome: c.nome,
          produtos: c.produtos.map((p) => ({
            id: p.id,
            nome: p.nome,
            descricao: p.descricao,
            precoCentavos: p.precoCentavos,
            limiteAcompanhamentos: p.limiteAcompanhamentos,
            imagemUrl: p.imagemUrl,
          })),
        })),
      caldas: adicionais
        .filter((a) => a.tipo === 'CALDA')
        .map(({ id, nome }) => ({ id, nome })),
      extras: adicionais
        .filter((a) => a.tipo === 'EXTRA')
        .map(({ id, nome, precoCentavos, imagemUrl }) => ({
          id,
          nome,
          precoCentavos,
          imagemUrl,
        })),
      acompanhamentos: adicionais
        .filter((a) => a.tipo === 'ACOMPANHAMENTO')
        .map(({ id, nome }) => ({ id, nome })),
      regras: {
        extrasContamNoLimite: config.extrasContamNoLimite,
        maxRepeticaoPorAdicional: config.maxRepeticaoPorAdicional,
        maxExtrasPorItem: config.maxExtrasPorItem,
      },
    };
  }
}
