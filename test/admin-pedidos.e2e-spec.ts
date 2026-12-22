import request from 'supertest';
import { ADMIN_DEV } from '../prisma/seed.js';
import { AdminPedidosService } from '../src/pedidos/admin-pedidos.service.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

/** CA-31 (fila e transições) e CA-32 (expiração com relógio controlado). */
describe('Pedidos no painel da loja (e2e) [CA-31] [CA-32]', () => {
  let t: TestApp;
  let sessao: string;
  let copo: number;
  let centro: number;

  const novoPedido = async (
    modalidade: 'ENTREGA' | 'RETIRADA',
    forma = 'PIX_AGORA',
  ) => {
    const corpo = {
      modalidade,
      formaPagamento: forma,
      cliente: { nome: 'Bia', telefone: '11912345678' },
      itens: [{ produtoId: copo, quantidade: 2, adicionais: [] }],
      ...(modalidade === 'ENTREGA'
        ? {
            endereco: {
              cep: '01001000',
              rua: 'Rua B',
              numero: '5',
              bairroId: centro,
            },
          }
        : {}),
    };
    const res = await request(t.http).post('/pedidos').send(corpo).expect(201);
    const p = await t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: res.body.token },
    });
    return p.id;
  };

  const mudar = (id: string, para: string, motivo?: string) =>
    request(t.http)
      .post(`/admin/pedidos/${id}/status`)
      .set('Cookie', sessao)
      .send({ para, motivo });

  beforeAll(async () => {
    t = await createTestApp();
    copo = (
      await t.prisma.produto.findFirstOrThrow({
        where: { nome: 'Copo 300 ml' },
      })
    ).id;
    centro = (
      await t.prisma.bairro.findFirstOrThrow({ where: { nome: 'Centro' } })
    ).id;
    const login = await request(t.http)
      .post('/admin/login')
      .send({ email: ADMIN_DEV.email, senha: ADMIN_DEV.senha })
      .expect(200);
    sessao = ([] as string[])
      .concat(login.headers['set-cookie'])[0]
      .split(';')[0];
  });

  afterAll(async () => {
    await t.app.close();
  });

  afterEach(() => t.relogio.definir('2026-12-22T19:00:00-03:00'));

  it('sem sessão → 401', async () => {
    await request(t.http).get('/admin/pedidos').expect(401);
  });

  it('caminho feliz da entrega com Pix: confirmar → aceitar → preparar → sair → concluir', async () => {
    const id = await novoPedido('ENTREGA');
    const fila = await request(t.http)
      .get('/admin/pedidos')
      .set('Cookie', sessao)
      .expect(200);
    const naFila = fila.body.find((p: { id: string }) => p.id === id);
    expect(naFila).toMatchObject({
      status: 'AGUARDANDO_PAGAMENTO',
      proximos: ['RECEBIDO', 'CANCELADO'],
      cliente: { nome: 'Bia', telefone: '+5511912345678' },
      endereco: { rua: 'Rua B', numero: '5', bairro: 'Centro' },
    });

    for (const para of [
      'RECEBIDO',
      'ACEITO',
      'EM_PREPARO',
      'SAIU_PARA_ENTREGA',
      'CONCLUIDO',
    ]) {
      t.relogio.avancarMinutos(1);
      const res = await mudar(id, para).expect(200);
      expect(res.body.status).toBe(para);
    }

    const { body } = await request(t.http)
      .get(`/admin/pedidos/${id}`)
      .set('Cookie', sessao)
      .expect(200);
    expect(body.proximos).toEqual([]);
    // RN-26: histórico com autor e horário
    expect(
      body.historico.map(
        (h: { para: string; autor: string }) => `${h.para}:${h.autor}`,
      ),
    ).toEqual([
      'AGUARDANDO_PAGAMENTO:cliente',
      `RECEBIDO:${ADMIN_DEV.email}`,
      `ACEITO:${ADMIN_DEV.email}`,
      `EM_PREPARO:${ADMIN_DEV.email}`,
      `SAIU_PARA_ENTREGA:${ADMIN_DEV.email}`,
      `CONCLUIDO:${ADMIN_DEV.email}`,
    ]);
    expect(body.historico[1].em).toBe('2026-12-22T22:01:00.000Z');

    // concluído sai da fila padrão (em andamento) mas aparece filtrando
    const andamento = await request(t.http)
      .get('/admin/pedidos')
      .set('Cookie', sessao);
    expect(andamento.body.some((p: { id: string }) => p.id === id)).toBe(false);
    const concluidos = await request(t.http)
      .get('/admin/pedidos?status=CONCLUIDO,CANCELADO')
      .set('Cookie', sessao)
      .expect(200);
    expect(concluidos.body.some((p: { id: string }) => p.id === id)).toBe(true);
  });

  it('retirada pagando na loja já nasce RECEBIDO; não pode "sair para entrega"', async () => {
    const id = await novoPedido('RETIRADA', 'CARTAO_NO_RECEBIMENTO');
    await mudar(id, 'ACEITO').expect(200);
    await mudar(id, 'EM_PREPARO').expect(200);
    const r = await mudar(id, 'SAIU_PARA_ENTREGA').expect(409);
    expect(r.body.message).toBe(
      'Transição inválida: EM_PREPARO → SAIU_PARA_ENTREGA',
    );
    await mudar(id, 'PRONTO_PARA_RETIRADA').expect(200);
  });

  it('RN-20: pular etapas → 409 ("concluido" num pedido recebido)', async () => {
    const id = await novoPedido('RETIRADA', 'PIX_NO_RECEBIMENTO');
    const r = await mudar(id, 'CONCLUIDO').expect(409);
    expect(r.body.message).toBe('Transição inválida: RECEBIDO → CONCLUIDO');
  });

  it('RN-24: "confirmar pagamento" só em aguardando pagamento', async () => {
    const id = await novoPedido('RETIRADA', 'PIX_NO_RECEBIMENTO'); // já RECEBIDO
    await mudar(id, 'RECEBIDO').expect(409);
  });

  it('RN-21: recusa exige motivo (422); com motivo → RECUSADO e motivo no histórico', async () => {
    const id = await novoPedido('RETIRADA', 'DINHEIRO_NO_RECEBIMENTO');
    const sem = await mudar(id, 'RECUSADO').expect(422);
    expect(sem.body.erros).toEqual([
      { campo: 'motivo', mensagem: 'Informe o motivo' },
    ]);
    await mudar(id, 'RECUSADO', 'Acabou o açaí').expect(200);

    const acompanhamento = await t.prisma.pedido.findUniqueOrThrow({
      where: { id },
    });
    const { body } = await request(t.http)
      .get(`/acompanhar/${acompanhamento.tokenAcompanhamento}`)
      .expect(200);
    expect(body.status).toBe('RECUSADO');
    expect(body.historico.at(-1)).toMatchObject({
      status: 'RECUSADO',
      motivo: 'Acabou o açaí',
    });
    expect(JSON.stringify(body)).not.toContain(ADMIN_DEV.email); // autor não vaza para o cliente
  });

  it('cancelamento com motivo a partir de qualquer status em andamento; final é final', async () => {
    const id = await novoPedido('ENTREGA');
    await mudar(id, 'CANCELADO', 'Cliente desistiu').expect(200);
    await mudar(id, 'RECEBIDO').expect(409);
  });

  it('EXPIRADO não é ação manual', async () => {
    const id = await novoPedido('ENTREGA');
    await mudar(id, 'EXPIRADO').expect(409);
  });

  it('id inexistente ou malformado → 404; status desconhecido → 400', async () => {
    await mudar('00000000-0000-7000-8000-000000000000', 'ACEITO').expect(404);
    await mudar('nao-e-uuid', 'ACEITO').expect(404);
    const id = await novoPedido('RETIRADA', 'PIX_NO_RECEBIMENTO');
    await mudar(id, 'VOANDO').expect(400);
  });

  // ─────────── CA-32 ───────────

  it('CA-32/RN-25: Pix criado às 19:00 com prazo de 20 min está expirado às 19:21', async () => {
    const expiracao = t.app.get(AdminPedidosService);
    const id = await novoPedido('ENTREGA');
    const confirmado = await novoPedido('RETIRADA');
    await mudar(confirmado, 'RECEBIDO').expect(200); // pago a tempo: não expira

    t.relogio.definir('2026-12-22T19:19:59-03:00');
    await expiracao.expirarVencidos();
    expect(
      (await t.prisma.pedido.findUniqueOrThrow({ where: { id } })).status,
    ).toBe('AGUARDANDO_PAGAMENTO');

    t.relogio.definir('2026-12-22T19:21:00-03:00');
    expect(await expiracao.expirarVencidos()).toBeGreaterThanOrEqual(1);
    // idempotente: segunda rodada não expira de novo nem duplica histórico
    await expiracao.expirarVencidos();

    const p = await t.prisma.pedido.findUniqueOrThrow({
      where: { id },
      include: { historico: true },
    });
    expect(p.status).toBe('EXPIRADO');
    expect(p.historico.filter((h) => h.para === 'EXPIRADO')).toEqual([
      expect.objectContaining({ autor: 'sistema', de: 'AGUARDANDO_PAGAMENTO' }),
    ]);
    expect(
      (await t.prisma.pedido.findUniqueOrThrow({ where: { id: confirmado } }))
        .status,
    ).toBe('RECEBIDO');
  });
});
