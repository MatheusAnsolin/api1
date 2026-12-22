import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seed } from '../prisma/seed.js';
import {
  ACOMPANHAMENTOS,
  BAIRROS,
  CALDAS,
  EXTRAS,
  PRODUTOS,
} from '../prisma/seed-data.js';

describe('Seed (e2e) [CA-03]', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('carrega cardápio, configuração, horários, bairros, pagamentos e admin', async () => {
    expect(await prisma.produto.count()).toBe(PRODUTOS.length);
    expect(await prisma.adicional.count({ where: { tipo: 'CALDA' } })).toBe(
      CALDAS.length,
    );
    expect(await prisma.adicional.count({ where: { tipo: 'EXTRA' } })).toBe(
      EXTRAS.length,
    );
    expect(
      await prisma.adicional.count({ where: { tipo: 'ACOMPANHAMENTO' } }),
    ).toBe(ACOMPANHAMENTOS.length);
    expect(await prisma.bairro.count()).toBe(BAIRROS.length);
    expect(await prisma.horarioFuncionamento.count()).toBe(7);
    expect(await prisma.formaPagamentoModalidade.count()).toBe(8);
    expect(await prisma.usuario.count()).toBeGreaterThanOrEqual(1);
    const config = await prisma.configuracaoLoja.findUniqueOrThrow({
      where: { id: 1 },
    });
    expect(config.pedidoMinimoEntregaCentavos).toBe(1500);
  });

  it('é idempotente e não sobrescreve edições da loja', async () => {
    await prisma.produto.update({
      where: { nome: 'Copo 300 ml' },
      data: { precoCentavos: 1450 },
    });
    await seed(prisma);
    await seed(prisma);
    const copo = await prisma.produto.findUniqueOrThrow({
      where: { nome: 'Copo 300 ml' },
    });
    expect(copo.precoCentavos).toBe(1450);
    expect(await prisma.produto.count()).toBe(PRODUTOS.length);
    // restaura o valor do seed para os demais testes
    await prisma.produto.update({
      where: { id: copo.id },
      data: { precoCentavos: 1300 },
    });
  });
});
