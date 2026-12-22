import { Injectable } from '@nestjs/common';
import { LojaService } from '../loja/loja.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { casarBairro, normalizarNome } from './bairros.js';
import type { BairroPublicoDto, ConsultaCepDto } from './cep.dto.js';
import { ViaCepClient } from './viacep.client.js';

@Injectable()
export class CepService {
  constructor(
    private readonly viaCep: ViaCepClient,
    private readonly prisma: PrismaService,
    private readonly loja: LojaService,
  ) {}

  bairrosAtendidos(): Promise<BairroPublicoDto[]> {
    return this.prisma.bairro.findMany({
      where: { ativo: true },
      orderBy: { nome: 'asc' },
      select: { id: true, nome: true, taxaCentavos: true },
    });
  }

  /** CA-21 / RN-19: nunca falha por causa do serviço externo. */
  async consultar(cep: string): Promise<ConsultaCepDto> {
    const [endereco, config] = await Promise.all([
      this.viaCep.buscar(cep),
      this.loja.configuracao(),
    ]);
    if (!endereco) {
      return {
        encontrado: false,
        cep,
        rua: null,
        bairro: null,
        cidade: null,
        uf: null,
        cidadeAtendida: true,
        bairroAtendido: null,
      };
    }

    const cidadeAtendida =
      !config.cidadeEntrega ||
      (normalizarNome(config.cidadeEntrega) ===
        normalizarNome(endereco.cidade) &&
        (!config.ufEntrega ||
          config.ufEntrega.toUpperCase() === endereco.uf.toUpperCase()));

    const atendidos = await this.prisma.bairro.findMany({
      where: { ativo: true },
    });
    const bairro = cidadeAtendida
      ? casarBairro(endereco.bairro, atendidos)
      : null;

    return {
      encontrado: true,
      cep,
      rua: endereco.rua || null,
      bairro: endereco.bairro || null,
      cidade: endereco.cidade || null,
      uf: endereco.uf || null,
      cidadeAtendida,
      bairroAtendido: bairro
        ? {
            id: bairro.id,
            nome: bairro.nome,
            taxaCentavos: bairro.taxaCentavos,
          }
        : null,
    };
  }
}
