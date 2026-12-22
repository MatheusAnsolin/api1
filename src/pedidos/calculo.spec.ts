import {
  calcularItens,
  calcularTotais,
  validarPedidoMinimo,
  validarTroco,
  type AdicionalVigente,
  type ProdutoVigente,
  type RegrasMontagem,
} from './calculo.js';
import { reais } from './erros.js';
import { normalizarTelefone } from './telefone.js';

// Cardápio dos exemplos das regras de negócio.
const produtos = new Map<number, ProdutoVigente>([
  [
    1,
    {
      id: 1,
      nome: 'Copo 300 ml',
      precoCentavos: 1300,
      limiteAcompanhamentos: 3,
      ativo: true,
    },
  ],
  [
    2,
    {
      id: 2,
      nome: 'Barca 500 g',
      precoCentavos: 2200,
      limiteAcompanhamentos: 4,
      ativo: true,
    },
  ],
  [
    3,
    {
      id: 3,
      nome: 'Copo 200 ml',
      precoCentavos: 800,
      limiteAcompanhamentos: 2,
      ativo: false,
    },
  ],
]);
const ad = (
  id: number,
  nome: string,
  tipo: AdicionalVigente['tipo'],
  preco = 0,
  ativo = true,
): [number, AdicionalVigente] => [
  id,
  { id, nome, tipo, precoCentavos: preco, ativo },
];
const adicionais = new Map<number, AdicionalVigente>([
  ad(10, 'Chocolate', 'CALDA'),
  ad(11, 'Morango', 'CALDA'),
  ad(20, 'Morango', 'EXTRA', 500),
  ad(21, 'KitKat', 'EXTRA', 400),
  ad(22, 'Nutella', 'EXTRA', 200, false),
  ad(30, 'Granola', 'ACOMPANHAMENTO', 999), // preço de acompanhamento é ignorado (RN-06)
  ad(31, 'Leite em pó', 'ACOMPANHAMENTO'),
  ad(32, 'Paçoca', 'ACOMPANHAMENTO'),
  ad(33, 'Banana', 'ACOMPANHAMENTO'),
]);
const regras: RegrasMontagem = {
  extrasContamNoLimite: false,
  maxRepeticaoPorAdicional: 2,
  maxExtrasPorItem: 6,
};
const calc = (
  adicionaisItem: [number, number][],
  produtoId = 1,
  quantidade = 1,
  r = regras,
) =>
  calcularItens(
    [
      {
        produtoId,
        quantidade,
        adicionais: adicionaisItem.map(([adicionalId, q]) => ({
          adicionalId,
          quantidade: q,
        })),
      },
    ],
    produtos,
    adicionais,
    r,
  );
const mensagens = (r: ReturnType<typeof calc>) =>
  r.erros.map((e) => e.mensagem);

describe('calcularItens [CA-12]', () => {
  it('RN-07: 2× Copo 300 ml + Morango + KitKat + Granola = R$ 44,00', () => {
    const r = calc(
      [
        [20, 1],
        [21, 1],
        [30, 1],
      ],
      1,
      2,
    );
    expect(r.erros).toEqual([]);
    expect(r.itens[0]).toMatchObject({
      precoUnitarioCentavos: 2200,
      subtotalCentavos: 4400,
    });
    // ordem calda → extras → acompanhamentos (RN-17)
    expect(r.itens[0].adicionais.map((a) => a.tipo)).toEqual([
      'EXTRA',
      'EXTRA',
      'ACOMPANHAMENTO',
    ]);
  });

  it('RN-03: no máximo uma calda', () => {
    expect(mensagens(calc([[10, 1]]))).toEqual([]);
    expect(
      mensagens(
        calc([
          [10, 1],
          [11, 1],
        ]),
      ),
    ).toEqual(['Escolha no máximo uma calda']);
    expect(mensagens(calc([[10, 2]]))).toEqual(['Escolha no máximo uma calda']);
  });

  it('RN-04: limite vale para acompanhamentos; extras não contam por padrão', () => {
    const tres: [number, number][] = [
      [30, 1],
      [31, 1],
      [32, 1],
    ];
    expect(mensagens(calc([...tres, [20, 2]]))).toEqual([]);
    expect(mensagens(calc([...tres, [33, 1]]))).toEqual([
      'Limite de 3 acompanhamentos para Copo 300 ml',
    ]);
  });

  it('RN-04: com "extras contam no limite", extras ocupam o limite', () => {
    const r = calc(
      [
        [30, 1],
        [31, 1],
        [20, 2],
      ],
      1,
      1,
      { ...regras, extrasContamNoLimite: true },
    );
    expect(mensagens(r)).toEqual(['Limite de 3 adicionais para Copo 300 ml']);
  });

  it('RN-05: no máximo 2 por adicional, somando linhas repetidas', () => {
    expect(mensagens(calc([[30, 2]], 2))).toEqual([]);
    expect(mensagens(calc([[30, 3]], 2))).toEqual([
      'Máximo de 2 por adicional (Granola)',
    ]);
    expect(
      mensagens(
        calc(
          [
            [30, 2],
            [30, 1],
          ],
          2,
        ),
      ),
    ).toEqual(['Máximo de 2 por adicional (Granola)']);
  });

  it('RN-05: máximo de extras por item', () => {
    const r = calc(
      [
        [20, 2],
        [21, 2],
      ],
      1,
      1,
      { ...regras, maxExtrasPorItem: 3 },
    );
    expect(mensagens(r)).toEqual(['Máximo de 3 extras por item']);
  });

  it('RN-08: produto ou adicional esgotado/inexistente', () => {
    expect(mensagens(calc([], 3))).toEqual([
      'Copo 200 ml está esgotado no momento',
    ]);
    expect(mensagens(calc([], 99))).toEqual([
      'Produto não encontrado no cardápio',
    ]);
    expect(mensagens(calc([[22, 1]]))).toEqual([
      'Nutella está esgotado no momento',
    ]);
    expect(mensagens(calc([[999, 1]]))).toEqual([
      'Adicional não encontrado no cardápio',
    ]);
  });

  it('aponta o item com problema', () => {
    const r = calcularItens(
      [
        { produtoId: 1, quantidade: 1, adicionais: [] },
        {
          produtoId: 1,
          quantidade: 1,
          adicionais: [{ adicionalId: 10, quantidade: 2 }],
        },
      ],
      produtos,
      adicionais,
      regras,
    );
    expect(r.erros).toEqual([
      { campo: 'itens[1].adicionais', mensagem: 'Escolha no máximo uma calda' },
    ]);
  });

  it('pedido vazio', () => {
    expect(
      calcularItens([], produtos, adicionais, regras).erros[0].mensagem,
    ).toBe('O pedido está vazio');
  });
});

describe('totais, mínimo e troco', () => {
  it('RN-36: Pix agora 5% sobre R$ 44,00 + entrega R$ 5,00 = R$ 46,80', () => {
    expect(calcularTotais(4400, 500, 500)).toEqual({
      subtotalCentavos: 4400,
      descontoCentavos: 220,
      taxaEntregaCentavos: 500,
      totalCentavos: 4680,
    });
  });

  it('RN-36: desconto arredonda para baixo ao centavo', () => {
    expect(calcularTotais(1999, 0, 500).descontoCentavos).toBe(99); // 99,95 → 99
  });

  it('RN-13: sem desconto, total = itens + taxa', () => {
    expect(calcularTotais(4400, 500, 0).totalCentavos).toBe(4900);
  });

  it('RN-14: pedido mínimo da entrega', () => {
    expect(validarPedidoMinimo(1300, 1500)?.mensagem).toBe(
      `Pedido mínimo para entrega: ${reais(1500)}`,
    );
    expect(reais(1500)).toBe('R$ 15,00');
    expect(validarPedidoMinimo(1500, 1500)).toBeNull();
  });

  it('RN-35: troco', () => {
    expect(validarTroco(3000, 3200)?.mensagem).toBe(
      'Troco deve ser maior ou igual ao total',
    );
    expect(validarTroco(3200, 3200)).toBeNull();
    expect(validarTroco(undefined, 3200)).toBeNull();
  });
});

describe('normalizarTelefone [RN-31]', () => {
  it.each([
    ['(11) 98765-4321', '+5511987654321'],
    ['+55 11 98765-4321', '+5511987654321'],
    ['011987654321', '+5511987654321'],
    ['1133334444', '+551133334444'],
    ['11 8765-4321', null], // celular sem o 9 tem 10 dígitos e começa com 8: inválido
    ['(01) 98765-4321', null],
    ['98765-4321', null],
    ['', null],
  ])('%s → %s', (entrada, esperado) => {
    expect(normalizarTelefone(entrada)).toBe(esperado);
  });
});
