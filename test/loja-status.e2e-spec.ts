import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('GET /loja/status (e2e) [CA-11]', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.app.close();
  });

  afterEach(async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { fechadaManualmente: false },
    });
  });

  it('aberta no horário do seed', async () => {
    t.relogio.definir('2026-12-22T19:00:00-03:00');
    const { body } = await request(t.http).get('/loja/status').expect(200);
    expect(body).toEqual({
      nomeLoja: 'Rei do Açaí',
      aberta: true,
      motivo: null,
      proximaAbertura: null,
      fechaEm: '2026-12-23T01:00:00.000Z',
    });
  });

  it('fechada depois das 22h, abrindo no dia seguinte às 14h', async () => {
    t.relogio.definir('2026-12-22T22:05:00-03:00');
    const { body } = await request(t.http).get('/loja/status').expect(200);
    expect(body).toMatchObject({
      aberta: false,
      motivo: 'FORA_DO_HORARIO',
      proximaAbertura: '2026-12-23T17:00:00.000Z',
    });
  });

  it('"fechar agora" fecha mesmo dentro do horário', async () => {
    t.relogio.definir('2026-12-22T19:00:00-03:00');
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { fechadaManualmente: true },
    });
    const { body } = await request(t.http).get('/loja/status').expect(200);
    expect(body).toMatchObject({
      aberta: false,
      motivo: 'FECHADA_MANUALMENTE',
    });
  });
});
