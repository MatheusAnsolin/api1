/**
 * Seed idempotente: cria o que falta e NUNCA sobrescreve o que a loja editou no painel.
 * Admin: ADMIN_EMAIL / ADMIN_PASSWORD. Fora de produção há padrões de desenvolvimento;
 * em produção as duas variáveis são obrigatórias.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import argon2 from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  ACOMPANHAMENTOS,
  BAIRROS,
  CALDAS,
  CATEGORIAS,
  CONFIGURACAO,
  EXTRAS,
  FORMAS_PAGAMENTO,
  HORARIOS,
  PRODUTOS,
} from './seed-data.js';

export const ADMIN_DEV = { email: 'admin@rei.local', senha: 'acai-dev-123' };

export async function seed(prisma: PrismaClient): Promise<void> {
  await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    update: {},
    create: CONFIGURACAO,
  });

  for (const c of CATEGORIAS) {
    await prisma.categoria.upsert({
      where: { nome: c.nome },
      update: {},
      create: c,
    });
  }
  const categorias = new Map(
    (await prisma.categoria.findMany()).map((c) => [c.nome, c.id]),
  );
  for (const { categoria, ...p } of PRODUTOS) {
    await prisma.produto.upsert({
      where: { nome: p.nome },
      update: {},
      create: { ...p, categoriaId: categorias.get(categoria)! },
    });
  }

  const adicionais = [
    ...CALDAS.map((nome, i) => ({
      tipo: 'CALDA' as const,
      nome,
      precoCentavos: 0,
      ordem: i,
    })),
    ...EXTRAS.map((e, i) => ({ tipo: 'EXTRA' as const, ...e, ordem: i })),
    ...ACOMPANHAMENTOS.map((nome, i) => ({
      tipo: 'ACOMPANHAMENTO' as const,
      nome,
      precoCentavos: 0,
      ordem: i,
    })),
  ];
  for (const a of adicionais) {
    await prisma.adicional.upsert({
      where: { tipo_nome: { tipo: a.tipo, nome: a.nome } },
      update: {},
      create: a,
    });
  }

  for (const b of BAIRROS) {
    await prisma.bairro.upsert({
      where: { nome: b.nome },
      update: {},
      create: b,
    });
  }
  if ((await prisma.horarioFuncionamento.count()) === 0) {
    await prisma.horarioFuncionamento.createMany({ data: HORARIOS });
  }
  for (const f of FORMAS_PAGAMENTO) {
    await prisma.formaPagamentoModalidade.upsert({
      where: { modalidade_forma: { modalidade: f.modalidade, forma: f.forma } },
      update: {},
      create: f,
    });
  }

  const producao = process.env.NODE_ENV === 'production';
  const email =
    process.env.ADMIN_EMAIL ?? (producao ? undefined : ADMIN_DEV.email);
  const senha =
    process.env.ADMIN_PASSWORD ?? (producao ? undefined : ADMIN_DEV.senha);
  if (!email || !senha) {
    throw new Error(
      'seed: ADMIN_EMAIL e ADMIN_PASSWORD são obrigatórias em produção',
    );
  }
  const existe = await prisma.usuario.findUnique({ where: { email } });
  if (!existe) {
    await prisma.usuario.create({
      data: { email, nome: 'Loja', senhaHash: await argon2.hash(senha) },
    });
  }
}

const executadoDiretamente = process.argv[1]
  ?.replace(/\\/g, '/')
  .endsWith('prisma/seed.ts');
if (executadoDiretamente) {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });
  try {
    await seed(prisma);
    console.log('seed: ok');
  } finally {
    await prisma.$disconnect();
  }
}
