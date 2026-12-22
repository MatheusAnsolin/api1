import request from 'supertest';
import { createTestApp, type TestApp } from './utils/test-app.js';

describe('GET /cardapio (e2e) [CA-10]', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('devolve categorias ordenadas, produtos em centavos e as regras de montagem', async () => {
    const { body } = await request(t.http).get('/cardapio').expect(200);
    expect(body.categorias.map((c: { nome: string }) => c.nome)).toEqual([
      'Copos',
      'Barcas',
      'Sorvetes',
    ]);
    expect(body.categorias[0].produtos[1]).toMatchObject({
      nome: 'Copo 300 ml',
      precoCentavos: 1300,
      limiteAcompanhamentos: 3,
    });
    expect(body.caldas).toHaveLength(8);
    expect(body.extras[0]).toMatchObject({
      nome: 'Morango',
      precoCentavos: 500,
    });
    expect(body.acompanhamentos).toHaveLength(7);
    expect(body.regras).toEqual({
      extrasContamNoLimite: false,
      maxRepeticaoPorAdicional: 2,
      maxExtrasPorItem: 6,
    });
  });

  it('omite produto e adicional esgotados (RN-08) e categoria sem produto ativo', async () => {
    await t.prisma.produto.updateMany({
      where: { nome: { in: ['Copo 200 ml', 'Sorvete 1 L'] } },
      data: { ativo: false },
    });
    await t.prisma.adicional.update({
      where: { tipo_nome: { tipo: 'EXTRA', nome: 'KitKat' } },
      data: { ativo: false },
    });
    try {
      const { body } = await request(t.http).get('/cardapio').expect(200);
      const nomes = body.categorias.flatMap(
        (c: { produtos: { nome: string }[] }) => c.produtos.map((p) => p.nome),
      );
      expect(nomes).not.toContain('Copo 200 ml');
      expect(
        body.categorias.map((c: { nome: string }) => c.nome),
      ).not.toContain('Sorvetes');
      expect(body.extras.map((e: { nome: string }) => e.nome)).not.toContain(
        'KitKat',
      );
    } finally {
      await t.prisma.produto.updateMany({ data: { ativo: true } });
      await t.prisma.adicional.updateMany({ data: { ativo: true } });
    }
  });
});
