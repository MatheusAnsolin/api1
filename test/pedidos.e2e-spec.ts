import request from 'supertest';
import { crcValido, lerPayloadPix } from '../src/pix/brcode.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

/**
 * CA-12 e CA-14: tabela de casos de POST /pedidos (cada regra com um caso válido e um inválido)
 * e o acompanhamento pelo token. Relógio fixo: terça 22/12/2026 19:00 em São Paulo (loja aberta).
 */
describe('POST /pedidos e GET /acompanhar/:token (e2e) [CA-12] [CA-14]', () => {
  let t: TestApp;
  const id: Record<string, number> = {};

  type Linha = [nome: string, quantidade: number];
  const item = (produto: string, adicionais: Linha[] = [], quantidade = 1) => ({
    produtoId: id[`P:${produto}`],
    quantidade,
    adicionais: adicionais.map(([nome, q]) => ({
      adicionalId: id[nome],
      quantidade: q,
    })),
  });

  const retirada = (over: Record<string, unknown> = {}) => ({
    modalidade: 'RETIRADA',
    formaPagamento: 'PIX_NO_RECEBIMENTO',
    cliente: { nome: 'Ana', telefone: '(11) 98765-4321' },
    itens: [item('Copo 300 ml')],
    ...over,
  });

  const entrega = (over: Record<string, unknown> = {}) => ({
    modalidade: 'ENTREGA',
    formaPagamento: 'PIX_AGORA',
    cliente: { nome: 'Ana', telefone: '11987654321' },
    endereco: {
      cep: '01001-000',
      rua: 'Rua das Flores',
      numero: '10',
      bairroId: id['B:Centro'],
    },
    itens: [item('Copo 300 ml', [], 2)],
    ...over,
  });

  const post = (body: object) => request(t.http).post('/pedidos').send(body);

  beforeAll(async () => {
    t = await createTestApp();
    for (const p of await t.prisma.produto.findMany()) id[`P:${p.nome}`] = p.id;
    for (const a of await t.prisma.adicional.findMany())
      id[`${a.tipo[0]}:${a.nome}`] = a.id;
    for (const b of await t.prisma.bairro.findMany()) id[`B:${b.nome}`] = b.id;
  });

  afterAll(async () => {
    await t.app.close();
  });

  afterEach(async () => {
    t.relogio.definir('2026-12-22T19:00:00-03:00');
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: {
        descontoPixBasisPoints: 0,
        fechadaManualmente: false,
        extrasContamNoLimite: false,
      },
    });
  });

  // ─────────── casos inválidos: 422 com mensagem legível e campo ───────────
  const invalidos: [
    regra: string,
    corpo: () => object,
    campo: string,
    mensagem: string,
  ][] = [
    [
      'RN-03 duas caldas',
      () =>
        retirada({
          itens: [
            item('Copo 300 ml', [
              ['C:Chocolate', 1],
              ['C:Morango', 1],
            ]),
          ],
        }),
      'itens[0].adicionais',
      'Escolha no máximo uma calda',
    ],
    [
      'RN-04 quatro acompanhamentos no Copo 300 ml',
      () =>
        retirada({
          itens: [
            item('Copo 300 ml', [
              ['A:Granola', 1],
              ['A:Paçoca', 1],
              ['A:Leite em pó', 1],
              ['A:Ovomaltine', 1],
            ]),
          ],
        }),
      'itens[0].adicionais',
      'Limite de 3 acompanhamentos para Copo 300 ml',
    ],
    [
      'RN-05 três vezes o mesmo adicional',
      () => retirada({ itens: [item('Barca 500 g', [['A:Granola', 3]])] }),
      'itens[0].adicionais',
      'Máximo de 2 por adicional (Granola)',
    ],
    [
      'RN-05 extras acima do máximo por item (6)',
      () =>
        retirada({
          itens: [
            item('Copo 500 ml', [
              ['E:Morango', 2],
              ['E:KitKat', 2],
              ['E:Bis', 2],
              ['E:Kiwi', 1],
            ]),
          ],
        }),
      'itens[0].adicionais',
      'Máximo de 6 extras por item',
    ],
    [
      'RN-08 produto inexistente',
      () =>
        retirada({
          itens: [{ produtoId: 999_999, quantidade: 1, adicionais: [] }],
        }),
      'itens[0]',
      'Produto não encontrado no cardápio',
    ],
    [
      'RN-12/19 entrega sem endereço',
      () => entrega({ endereco: undefined }),
      'endereco',
      'Informe o endereço de entrega',
    ],
    [
      'RN-19 entrega sem número',
      () =>
        entrega({
          endereco: {
            cep: '01001000',
            rua: 'Rua A',
            numero: ' ',
            bairroId: id['B:Centro'],
          },
        }),
      'endereco.numero',
      'Informe o número',
    ],
    [
      'RN-14 bairro não atendido',
      () =>
        entrega({
          endereco: {
            cep: '01001000',
            rua: 'Rua A',
            numero: '1',
            bairroId: 999_999,
          },
        }),
      'endereco.bairroId',
      'Não entregamos neste bairro',
    ],
    [
      'RN-14 abaixo do pedido mínimo (R$ 13,00 < R$ 15,00)',
      () => entrega({ itens: [item('Copo 300 ml')] }),
      'itens',
      'Pedido mínimo para entrega: R$ 15,00',
    ],
    [
      'RN-32 dinheiro na entrega (só Pix agora)',
      () => entrega({ formaPagamento: 'DINHEIRO_NO_RECEBIMENTO' }),
      'formaPagamento',
      'Forma de pagamento indisponível para entrega',
    ],
    [
      'RN-35 troco menor que o total',
      () =>
        retirada({
          formaPagamento: 'DINHEIRO_NO_RECEBIMENTO',
          trocoParaCentavos: 1000,
        }),
      'trocoParaCentavos',
      'Troco deve ser maior ou igual ao total',
    ],
    [
      'RN-31 telefone inválido',
      () => retirada({ cliente: { nome: 'Ana', telefone: '98765-4321' } }),
      'cliente.telefone',
      'WhatsApp inválido. Use DDD + número, ex.: (11) 98765-4321',
    ],
  ];

  it.each(invalidos)('422: %s', async (_regra, corpo, campo, mensagem) => {
    const res = await post(corpo()).expect(422);
    expect(res.body.message).toBe(mensagem);
    expect(res.body.erros).toContainEqual({ campo, mensagem });
  });

  it('422: adicional esgotado (RN-08)', async () => {
    await t.prisma.adicional.update({
      where: { id: id['E:KitKat'] },
      data: { ativo: false },
    });
    try {
      const res = await post(
        retirada({ itens: [item('Copo 300 ml', [['E:KitKat', 1]])] }),
      ).expect(422);
      expect(res.body.message).toBe('KitKat está esgotado no momento');
    } finally {
      await t.prisma.adicional.update({
        where: { id: id['E:KitKat'] },
        data: { ativo: true },
      });
    }
  });

  it('422: loja fechada, com o próximo horário (RN-15)', async () => {
    t.relogio.definir('2026-12-22T22:05:00-03:00');
    const res = await post(retirada()).expect(422);
    expect(res.body.message).toBe('Loja fechada. Abre amanhã às 14:00');
  });

  it('422: "fechar agora" (RN-15)', async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { fechadaManualmente: true },
    });
    const res = await post(retirada()).expect(422);
    expect(res.body.message).toBe('Loja fechada no momento');
  });

  it('422 reúne todos os problemas do formulário de uma vez', async () => {
    const res = await post(
      entrega({
        cliente: { nome: 'Ana', telefone: '123' },
        endereco: {
          cep: '1',
          rua: 'Rua A',
          numero: '1',
          bairroId: id['B:Centro'],
        },
      }),
    ).expect(422);
    expect(res.body.erros.map((e: { campo: string }) => e.campo)).toEqual([
      'cliente.telefone',
      'endereco.cep',
    ]);
  });

  it('400: forma do corpo inválida (tipo errado) não chega às regras', async () => {
    await post({ ...retirada(), itens: 'nada' }).expect(400);
    await post({ ...retirada(), modalidade: 'DRONE' }).expect(400);
  });

  // ─────────── casos válidos ───────────

  it('RN-04/07/10: extras não contam no limite; preço do servidor; total do cliente ignorado', async () => {
    const res = await post(
      retirada({
        totalCentavos: 0, // RN-10: ignorado
        itens: [
          {
            ...item('Copo 300 ml', [
              ['C:Chocolate', 1],
              ['E:Morango', 1],
              ['E:KitKat', 1],
              ['A:Granola', 1],
              ['A:Paçoca', 1],
              ['A:Leite em pó', 1],
            ]),
            quantidade: 2,
            precoCentavos: 1, // ignorado também
          },
        ],
      }),
    ).expect(201);
    expect(res.body).toMatchObject({
      status: 'RECEBIDO',
      subtotalCentavos: 4400,
      descontoCentavos: 0,
      taxaEntregaCentavos: 0,
      totalCentavos: 4400,
      pixPayload: null,
      pagamentoExpiraEm: null,
    });
    expect(res.body.codigo).toMatch(/^RA-\d{4}$/);

    const salvo = await t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: res.body.token },
      include: { itens: { include: { adicionais: true } } },
    });
    expect(salvo.clienteTelefone).toBe('+5511987654321'); // RN-31
    expect(salvo.itens[0]).toMatchObject({
      produtoNome: 'Copo 300 ml',
      precoUnitarioCentavos: 2200,
      subtotalCentavos: 4400,
    });
    expect(salvo.itens[0].adicionais).toHaveLength(6); // RN-11: escolhas congeladas
  });

  it('RN-13/24/25/34/36: entrega com Pix agora e 5% de desconto', async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { descontoPixBasisPoints: 500 },
    });
    const res = await post(
      entrega({
        itens: [
          item(
            'Copo 300 ml',
            [
              ['E:Morango', 1],
              ['E:KitKat', 1],
            ],
            2,
          ),
        ],
      }),
    ).expect(201);
    expect(res.body).toMatchObject({
      status: 'AGUARDANDO_PAGAMENTO',
      subtotalCentavos: 4400,
      descontoCentavos: 220,
      taxaEntregaCentavos: 500,
      totalCentavos: 4680,
      pagamentoExpiraEm: '2026-12-22T22:20:00.000Z', // 19:00 SP + 20 min
    });
    const pix = lerPayloadPix(res.body.pixPayload);
    expect(crcValido(res.body.pixPayload)).toBe(true);
    expect(pix['54']).toBe('46.80');
    expect(pix['26.01']).toBe('pix@reidoacai.exemplo');
    expect(pix['62.05']).toBe(res.body.codigo.replace('-', ''));

    const salvo = await t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: res.body.token },
    });
    expect(salvo).toMatchObject({
      enderecoBairro: 'Centro',
      enderecoCep: '01001000',
    });
  });

  it('RN-32: Pix agora também na retirada; desconto não se aplica a outras formas', async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { descontoPixBasisPoints: 500 },
    });
    const pix = await post(retirada({ formaPagamento: 'PIX_AGORA' })).expect(
      201,
    );
    expect(pix.body).toMatchObject({
      status: 'AGUARDANDO_PAGAMENTO',
      descontoCentavos: 65,
    });
    const cartao = await post(
      retirada({ formaPagamento: 'CARTAO_NO_RECEBIMENTO' }),
    ).expect(201);
    expect(cartao.body).toMatchObject({
      status: 'RECEBIDO',
      descontoCentavos: 0,
    });
  });

  it('RN-35: dinheiro com troco suficiente; troco descartado em outras formas', async () => {
    const res = await post(
      retirada({
        formaPagamento: 'DINHEIRO_NO_RECEBIMENTO',
        trocoParaCentavos: 2000,
      }),
    ).expect(201);
    const salvo = await t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: res.body.token },
    });
    expect(salvo.trocoParaCentavos).toBe(2000);

    const outro = await post(retirada({ trocoParaCentavos: 2000 })).expect(201);
    const salvoOutro = await t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: outro.body.token },
    });
    expect(salvoOutro.trocoParaCentavos).toBeNull();
  });

  it('RN-04: com "extras contam no limite", 3 acompanhamentos + 1 extra estoura', async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { extrasContamNoLimite: true },
    });
    const res = await post(
      retirada({
        itens: [
          item('Copo 300 ml', [
            ['A:Granola', 1],
            ['A:Paçoca', 1],
            ['A:Leite em pó', 1],
            ['E:Morango', 1],
          ]),
        ],
      }),
    ).expect(422);
    expect(res.body.message).toBe('Limite de 3 adicionais para Copo 300 ml');
  });

  // ─────────── CA-14 ───────────

  it('CA-14: acompanha pelo token, sem dados pessoais; token ≥ 128 bits', async () => {
    const criado = await post(entrega()).expect(201);
    expect(
      Buffer.from(criado.body.token, 'base64url').length * 8,
    ).toBeGreaterThanOrEqual(128);

    const { body } = await request(t.http)
      .get(`/acompanhar/${criado.body.token}`)
      .expect(200);
    expect(body).toMatchObject({
      codigo: criado.body.codigo,
      status: 'AGUARDANDO_PAGAMENTO',
      modalidade: 'ENTREGA',
      totalCentavos: 3100,
      pixPayload: criado.body.pixPayload,
      historico: [
        {
          status: 'AGUARDANDO_PAGAMENTO',
          em: '2026-12-22T22:00:00.000Z',
          motivo: null,
        },
      ],
    });
    expect(body.itens[0]).toMatchObject({
      produtoNome: 'Copo 300 ml',
      quantidade: 2,
    });
    const texto = JSON.stringify(body);
    expect(texto).not.toContain('98765');
    expect(texto).not.toContain('Rua das Flores');
  });

  it('CA-14: token inexistente → 404', async () => {
    await request(t.http).get('/acompanhar/nao-existe').expect(404);
  });
});
