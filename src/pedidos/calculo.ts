import { reais, type ErroRegra } from './erros.js';

/**
 * Montagem e preço dos itens (RN-03 a RN-07, RN-10). Função pura: recebe o cardápio vigente
 * do banco e o que o cliente escolheu; preços enviados pelo navegador não existem aqui.
 */

export type TipoAdicional = 'CALDA' | 'EXTRA' | 'ACOMPANHAMENTO';

export interface ProdutoVigente {
  id: number;
  nome: string;
  precoCentavos: number;
  limiteAcompanhamentos: number;
  ativo: boolean;
}

export interface AdicionalVigente {
  id: number;
  nome: string;
  tipo: TipoAdicional;
  precoCentavos: number;
  ativo: boolean;
}

export interface RegrasMontagem {
  extrasContamNoLimite: boolean;
  maxRepeticaoPorAdicional: number;
  maxExtrasPorItem: number;
}

export interface ItemEscolhido {
  produtoId: number;
  quantidade: number;
  adicionais: { adicionalId: number; quantidade: number }[];
  observacao?: string;
}

export interface AdicionalCalculado {
  adicionalId: number;
  tipo: TipoAdicional;
  nome: string;
  precoCentavos: number;
  quantidade: number;
}

export interface ItemCalculado {
  produtoId: number;
  produtoNome: string;
  precoBaseCentavos: number;
  quantidade: number;
  precoUnitarioCentavos: number;
  subtotalCentavos: number;
  observacao: string | null;
  adicionais: AdicionalCalculado[];
}

const ORDEM_TIPO: Record<TipoAdicional, number> = {
  CALDA: 0,
  EXTRA: 1,
  ACOMPANHAMENTO: 2,
};

export function calcularItens(
  itens: ItemEscolhido[],
  produtos: Map<number, ProdutoVigente>,
  adicionais: Map<number, AdicionalVigente>,
  regras: RegrasMontagem,
): { itens: ItemCalculado[]; erros: ErroRegra[] } {
  const erros: ErroRegra[] = [];
  const calculados: ItemCalculado[] = [];

  if (itens.length === 0) {
    return {
      itens: [],
      erros: [{ campo: 'itens', mensagem: 'O pedido está vazio' }],
    };
  }

  itens.forEach((item, i) => {
    const campo = `itens[${i}]`;
    const produto = produtos.get(item.produtoId);
    if (!produto || !produto.ativo) {
      erros.push({
        campo,
        mensagem: produto
          ? `${produto.nome} está esgotado no momento`
          : 'Produto não encontrado no cardápio',
      });
      return;
    }

    // Junta repetições do mesmo adicional enviadas em linhas separadas.
    const quantidades = new Map<number, number>();
    for (const a of item.adicionais) {
      quantidades.set(
        a.adicionalId,
        (quantidades.get(a.adicionalId) ?? 0) + a.quantidade,
      );
    }

    const escolhidos: AdicionalCalculado[] = [];
    let errouAdicional = false;
    for (const [adicionalId, quantidade] of quantidades) {
      const adicional = adicionais.get(adicionalId);
      if (!adicional || !adicional.ativo) {
        erros.push({
          campo: `${campo}.adicionais`,
          mensagem: adicional
            ? `${adicional.nome} está esgotado no momento`
            : 'Adicional não encontrado no cardápio',
        });
        errouAdicional = true;
        continue;
      }
      escolhidos.push({
        adicionalId,
        tipo: adicional.tipo,
        nome: adicional.nome,
        precoCentavos: adicional.tipo === 'EXTRA' ? adicional.precoCentavos : 0, // RN-06
        quantidade,
      });
    }
    if (errouAdicional) return;

    const somaTipo = (tipo: TipoAdicional) =>
      escolhidos
        .filter((a) => a.tipo === tipo)
        .reduce((s, a) => s + a.quantidade, 0);
    const caldas = somaTipo('CALDA');
    const extras = somaTipo('EXTRA');
    const acompanhamentos = somaTipo('ACOMPANHAMENTO');
    const antes = erros.length;

    // RN-03
    if (caldas > 1) {
      erros.push({
        campo: `${campo}.adicionais`,
        mensagem: 'Escolha no máximo uma calda',
      });
    }
    // RN-05: repetição por adicional (a calda já é limitada a 1 acima).
    const repetido = escolhidos.find(
      (a) =>
        a.tipo !== 'CALDA' && a.quantidade > regras.maxRepeticaoPorAdicional,
    );
    if (repetido) {
      erros.push({
        campo: `${campo}.adicionais`,
        mensagem: `Máximo de ${regras.maxRepeticaoPorAdicional} por adicional (${repetido.nome})`,
      });
    }
    // RN-05: total de extras.
    if (extras > regras.maxExtrasPorItem) {
      erros.push({
        campo: `${campo}.adicionais`,
        mensagem: `Máximo de ${regras.maxExtrasPorItem} extras por item`,
      });
    }
    // RN-04: limite do produto (extras só contam se configurado).
    const ocupados =
      acompanhamentos + (regras.extrasContamNoLimite ? extras : 0);
    if (ocupados > produto.limiteAcompanhamentos) {
      erros.push({
        campo: `${campo}.adicionais`,
        mensagem: regras.extrasContamNoLimite
          ? `Limite de ${produto.limiteAcompanhamentos} adicionais para ${produto.nome}`
          : `Limite de ${produto.limiteAcompanhamentos} acompanhamentos para ${produto.nome}`,
      });
    }
    if (erros.length > antes) return;

    // RN-07
    const precoUnitario =
      produto.precoCentavos +
      escolhidos.reduce((s, a) => s + a.precoCentavos * a.quantidade, 0);
    escolhidos.sort(
      (a, b) =>
        ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo] || a.nome.localeCompare(b.nome),
    );
    calculados.push({
      produtoId: produto.id,
      produtoNome: produto.nome,
      precoBaseCentavos: produto.precoCentavos,
      quantidade: item.quantidade,
      precoUnitarioCentavos: precoUnitario,
      subtotalCentavos: precoUnitario * item.quantidade,
      observacao: item.observacao?.trim() || null,
      adicionais: escolhidos,
    });
  });

  return { itens: calculados, erros };
}

export interface Totais {
  subtotalCentavos: number;
  descontoCentavos: number;
  taxaEntregaCentavos: number;
  totalCentavos: number;
}

/** RN-13 e RN-36: desconto do Pix agora só sobre os itens, arredondado para baixo. */
export function calcularTotais(
  subtotalCentavos: number,
  taxaEntregaCentavos: number,
  descontoPixBasisPoints: number,
): Totais {
  const descontoCentavos = Math.floor(
    (subtotalCentavos * descontoPixBasisPoints) / 10_000,
  );
  return {
    subtotalCentavos,
    descontoCentavos,
    taxaEntregaCentavos,
    totalCentavos: subtotalCentavos - descontoCentavos + taxaEntregaCentavos,
  };
}

/** RN-14: pedido mínimo da entrega, comparado ao valor dos itens. */
export function validarPedidoMinimo(
  subtotal: number,
  minimo: number,
): ErroRegra | null {
  return subtotal < minimo
    ? {
        campo: 'itens',
        mensagem: `Pedido mínimo para entrega: ${reais(minimo)}`,
      }
    : null;
}

/** RN-35: troco para ≥ total. */
export function validarTroco(
  trocoPara: number | undefined,
  total: number,
): ErroRegra | null {
  return trocoPara !== undefined && trocoPara < total
    ? {
        campo: 'trocoParaCentavos',
        mensagem: 'Troco deve ser maior ou igual ao total',
      }
    : null;
}
