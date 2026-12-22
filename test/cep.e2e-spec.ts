import request from 'supertest';
import { vi } from 'vitest';
import { ViaCepClient } from '../src/cep/viacep.client.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('GET /cep/:cep e /bairros (e2e) [CA-21]', () => {
  let t: TestApp;
  let buscar: ReturnType<typeof vi.spyOn>;

  beforeAll(async () => {
    t = await createTestApp();
    // Sem rede nos testes: o ViaCEP é simulado.
    buscar = vi.spyOn(t.app.get(ViaCepClient), 'buscar');
  });

  afterAll(async () => {
    await t.app.close();
  });

  afterEach(async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { cidadeEntrega: null, ufEntrega: null },
    });
  });

  it('casa o bairro do ViaCEP com o bairro atendido (sinônimo)', async () => {
    buscar.mockResolvedValue({
      cep: '01001000',
      rua: 'Rua das Flores',
      bairro: 'Jd. Primavera',
      cidade: 'São Paulo',
      uf: 'SP',
    });
    const { body } = await request(t.http).get('/cep/01001-000').expect(200);
    expect(body).toMatchObject({
      encontrado: true,
      rua: 'Rua das Flores',
      cidadeAtendida: true,
      bairroAtendido: { nome: 'Jardim Primavera', taxaCentavos: 700 },
    });
  });

  it('bairro fora da lista → bairroAtendido null', async () => {
    buscar.mockResolvedValue({
      cep: '01001000',
      rua: 'Rua X',
      bairro: 'Moema',
      cidade: 'São Paulo',
      uf: 'SP',
    });
    const { body } = await request(t.http).get('/cep/01001000').expect(200);
    expect(body).toMatchObject({ encontrado: true, bairroAtendido: null });
  });

  it('ViaCEP fora do ar → 200 com encontrado=false (nunca 5xx)', async () => {
    buscar.mockResolvedValue(null);
    const { body } = await request(t.http).get('/cep/01001000').expect(200);
    expect(body).toMatchObject({ encontrado: false, bairroAtendido: null });
  });

  it('cidade diferente da configurada → cidadeAtendida=false', async () => {
    await t.prisma.configuracaoLoja.update({
      where: { id: 1 },
      data: { cidadeEntrega: 'Campinas', ufEntrega: 'SP' },
    });
    buscar.mockResolvedValue({
      cep: '01001000',
      rua: 'Rua X',
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
    });
    const { body } = await request(t.http).get('/cep/01001000').expect(200);
    expect(body).toMatchObject({ cidadeAtendida: false, bairroAtendido: null });
  });

  it('CEP mal formado → 400', async () => {
    await request(t.http).get('/cep/123').expect(400);
  });

  it('GET /bairros lista os atendidos com taxa', async () => {
    const { body } = await request(t.http).get('/bairros').expect(200);
    expect(body.map((b: { nome: string }) => b.nome)).toEqual([
      'Centro',
      'Jardim Primavera',
      'Vila Nova',
    ]);
  });
});
