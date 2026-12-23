import request from 'supertest';
import { ADMIN_DEV } from '../prisma/seed.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

/**
 * CA-33: CRUD do cardápio no painel (ADR 0012). Os e2e compartilham o banco semeado:
 * tudo o que este arquivo cria ele mesmo remove, e o que altera do seed ele restaura.
 */
describe('Cardápio no painel da loja (e2e) [CA-33]', () => {
  let t: TestApp;
  let sessao: string;
  let copos: number;

  const api = () => ({
    get: (url: string) => request(t.http).get(url).set('Cookie', sessao),
    post: (url: string, corpo: object) =>
      request(t.http).post(url).set('Cookie', sessao).send(corpo),
    patch: (url: string, corpo: object) =>
      request(t.http).patch(url).set('Cookie', sessao).send(corpo),
    put: (url: string, corpo: object) =>
      request(t.http).put(url).set('Cookie', sessao).send(corpo),
    del: (url: string) => request(t.http).delete(url).set('Cookie', sessao),
  });

  const pedidoDeUmCopo = async (produtoId: number) => {
    const res = await request(t.http)
      .post('/pedidos')
      .send({
        modalidade: 'RETIRADA',
        formaPagamento: 'DINHEIRO_NO_RECEBIMENTO',
        cliente: { nome: 'Caio', telefone: '11987654321' },
        itens: [{ produtoId, quantidade: 1, adicionais: [] }],
      })
      .expect(201);
    return t.prisma.pedido.findFirstOrThrow({
      where: { tokenAcompanhamento: res.body.token },
    });
  };

  beforeAll(async () => {
    t = await createTestApp();
    copos = (
      await t.prisma.categoria.findFirstOrThrow({ where: { nome: 'Copos' } })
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

  it('sem sessão → 401 em todas as rotas', async () => {
    await request(t.http).get('/admin/categorias').expect(401);
    await request(t.http).post('/admin/produtos').send({}).expect(401);
    await request(t.http).patch('/admin/adicionais/1').send({}).expect(401);
    await request(t.http).put('/admin/produtos/ordem').send({}).expect(401);
    await request(t.http).delete('/admin/categorias/1').expect(401);
  });

  describe('categorias', () => {
    it('CRUD completo; nome repetido → 409; só sai se vazia', async () => {
      const criada = await api()
        .post('/admin/categorias', { nome: '  Combos  ' })
        .expect(201);
      expect(criada.body).toMatchObject({
        nome: 'Combos',
        ativo: true,
        totalProdutos: 0,
      });
      const id = criada.body.id as number;

      await api().post('/admin/categorias', { nome: 'Copos' }).expect(409);
      await api()
        .patch(`/admin/categorias/${id}`, { nome: 'Copos' })
        .expect(409);

      const editada = await api()
        .patch(`/admin/categorias/${id}`, { nome: 'Combos da casa' })
        .expect(200);
      expect(editada.body.nome).toBe('Combos da casa');

      await api().del(`/admin/categorias/${copos}`).expect(409);
      await api().del(`/admin/categorias/${id}`).expect(204);
      await api().patch(`/admin/categorias/${id}`, { nome: 'x' }).expect(404);
    });

    it('reordena com a lista completa; lista incompleta → 422', async () => {
      const antes = (await api().get('/admin/categorias').expect(200)).body as {
        id: number;
      }[];
      const ids = antes.map((c) => c.id);

      await api()
        .put('/admin/categorias/ordem', { ids: ids.slice(1) })
        .expect(422);

      const invertida = [...ids].reverse();
      const res = await api()
        .put('/admin/categorias/ordem', { ids: invertida })
        .expect(200);
      expect(res.body.map((c: { id: number }) => c.id)).toEqual(invertida);

      const publico = await request(t.http).get('/cardapio').expect(200);
      const idsPublicos = publico.body.categorias.map(
        (c: { id: number }) => c.id,
      );
      expect(idsPublicos).toEqual(
        invertida.filter((id) => idsPublicos.includes(id)),
      );

      await api().put('/admin/categorias/ordem', { ids }).expect(200);
    });
  });

  describe('produtos', () => {
    it('cria, valida, esgota, reordena e exclui o que nunca foi vendido', async () => {
      const base = {
        categoriaId: copos,
        nome: 'Copo 1 L (teste)',
        precoCentavos: 3500,
        limiteAcompanhamentos: 5,
        imagemUrl: '/img/acai.png',
      };

      const invalido = await api()
        .post('/admin/produtos', {
          ...base,
          precoCentavos: -1,
          imagemUrl: 'https://exemplo.com/a.png',
        })
        .expect(400);
      expect(JSON.stringify(invalido.body)).toMatch(/galeria/);
      await api()
        .post('/admin/produtos', { ...base, categoriaId: 999_999 })
        .expect(422);

      const criado = await api().post('/admin/produtos', base).expect(201);
      expect(criado.body).toMatchObject({
        ...base,
        ativo: true,
        vendido: false,
      });
      const id = criado.body.id as number;

      await api()
        .post('/admin/produtos', { ...base, nome: 'Copo 300 ml' })
        .expect(409);

      // Aparece no cardápio do cliente; esgotado, some (RN-08).
      const nomesPublicos = async () =>
        (await request(t.http).get('/cardapio').expect(200)).body.categorias
          .flatMap((c: { produtos: { nome: string }[] }) => c.produtos)
          .map((p: { nome: string }) => p.nome);
      expect(await nomesPublicos()).toContain(base.nome);
      await api().patch(`/admin/produtos/${id}`, { ativo: false }).expect(200);
      expect(await nomesPublicos()).not.toContain(base.nome);

      // O painel lista os inativos.
      const lista = await api()
        .get(`/admin/produtos?categoriaId=${copos}`)
        .expect(200);
      const ids = lista.body.map((p: { id: number }) => p.id) as number[];
      expect(ids.at(-1)).toBe(id);

      // Novo produto vai para o topo da categoria.
      await api()
        .put('/admin/produtos/ordem', { ids: [id, ...ids.slice(0, -1)] })
        .expect(200);
      const reordenada = await api()
        .get(`/admin/produtos?categoriaId=${copos}`)
        .expect(200);
      expect(reordenada.body[0].id).toBe(id);

      // Misturar categorias na ordem → 422.
      const barca = await t.prisma.produto.findFirstOrThrow({
        where: { nome: 'Barca 500 g' },
      });
      await api()
        .put('/admin/produtos/ordem', { ids: [...ids, barca.id] })
        .expect(422);

      // Imagem removida (null) é aceita.
      const semFoto = await api()
        .patch(`/admin/produtos/${id}`, { imagemUrl: null })
        .expect(200);
      expect(semFoto.body.imagemUrl).toBeNull();

      await api().del(`/admin/produtos/${id}`).expect(204);
      await api()
        .put('/admin/produtos/ordem', { ids: ids.slice(0, -1) })
        .expect(200);
    });

    it('alterar o preço não muda o pedido anterior; o pedido novo usa o preço novo (RN-11)', async () => {
      const copo = await t.prisma.produto.findFirstOrThrow({
        where: { nome: 'Copo 300 ml' },
      });
      const precoOriginal = copo.precoCentavos;
      try {
        const antes = await pedidoDeUmCopo(copo.id);
        expect(antes.totalCentavos).toBe(precoOriginal);

        const novoPreco = precoOriginal + 250;
        const res = await api()
          .patch(`/admin/produtos/${copo.id}`, { precoCentavos: novoPreco })
          .expect(200);
        expect(res.body.vendido).toBe(true);

        const antigoRelido = await t.prisma.pedido.findUniqueOrThrow({
          where: { id: antes.id },
          include: { itens: true },
        });
        expect(antigoRelido.totalCentavos).toBe(precoOriginal);
        expect(antigoRelido.itens[0].precoBaseCentavos).toBe(precoOriginal);

        const depois = await pedidoDeUmCopo(copo.id);
        expect(depois.totalCentavos).toBe(novoPreco);

        // Vendido: não exclui, só desativa.
        const recusa = await api()
          .del(`/admin/produtos/${copo.id}`)
          .expect(409);
        expect(recusa.body.message).toBe(
          'Já foi vendido: desative em vez de excluir',
        );
      } finally {
        await t.prisma.produto.update({
          where: { id: copo.id },
          data: { precoCentavos: precoOriginal },
        });
      }
    });
  });

  describe('adicionais', () => {
    it('extra tem preço; calda e acompanhamento são grátis (RN-06)', async () => {
      await api()
        .post('/admin/adicionais', {
          tipo: 'ACOMPANHAMENTO',
          nome: 'Granola (teste)',
          precoCentavos: 100,
        })
        .expect(422);

      const extra = await api()
        .post('/admin/adicionais', {
          tipo: 'EXTRA',
          nome: 'Nutella (teste)',
          precoCentavos: 600,
          imagemUrl: '/img/nutella.webp',
        })
        .expect(201);
      expect(extra.body).toMatchObject({ tipo: 'EXTRA', vendido: false });

      // Mesmo nome em outro tipo é permitido; no mesmo tipo, 409.
      const calda = await api()
        .post('/admin/adicionais', { tipo: 'CALDA', nome: 'Nutella (teste)' })
        .expect(201);
      expect(calda.body.precoCentavos).toBe(0);
      await api()
        .post('/admin/adicionais', { tipo: 'EXTRA', nome: 'Nutella (teste)' })
        .expect(409);
      await api()
        .patch(`/admin/adicionais/${calda.body.id}`, { precoCentavos: 50 })
        .expect(422);

      // O tipo não muda depois de criado (campo descartado pelo whitelist).
      const semMudarTipo = await api()
        .patch(`/admin/adicionais/${extra.body.id}`, {
          tipo: 'CALDA',
          precoCentavos: 700,
        })
        .expect(200);
      expect(semMudarTipo.body).toMatchObject({
        tipo: 'EXTRA',
        precoCentavos: 700,
      });

      // Reordena os extras: o novo vai para o topo e aparece primeiro no cardápio.
      const extras = (
        await api().get('/admin/adicionais?tipo=EXTRA').expect(200)
      ).body as { id: number; tipo: string }[];
      expect(extras.every((a) => a.tipo === 'EXTRA')).toBe(true);
      const outros = extras
        .map((a) => a.id)
        .filter((id) => id !== extra.body.id);
      await api()
        .put('/admin/adicionais/ordem', { ids: [extra.body.id, ...outros] })
        .expect(200);
      const publico = await request(t.http).get('/cardapio').expect(200);
      expect(publico.body.extras[0].nome).toBe('Nutella (teste)');

      await api().del(`/admin/adicionais/${extra.body.id}`).expect(204);
      await api().del(`/admin/adicionais/${calda.body.id}`).expect(204);
      await api().put('/admin/adicionais/ordem', { ids: outros }).expect(200);
    });

    it('adicional já vendido não é excluído', async () => {
      const vendido = await t.prisma.itemAdicional.findFirst({
        where: { adicionalId: { not: null } },
      });
      // Os e2e de pedidos rodam depois deste arquivo: cria a venda aqui se preciso.
      let adicionalId = vendido?.adicionalId;
      if (!adicionalId) {
        const morango = await t.prisma.adicional.findFirstOrThrow({
          where: { tipo: 'EXTRA', nome: 'Morango' },
        });
        const copo = await t.prisma.produto.findFirstOrThrow({
          where: { nome: 'Copo 300 ml' },
        });
        await request(t.http)
          .post('/pedidos')
          .send({
            modalidade: 'RETIRADA',
            formaPagamento: 'DINHEIRO_NO_RECEBIMENTO',
            cliente: { nome: 'Caio', telefone: '11987654321' },
            itens: [
              {
                produtoId: copo.id,
                quantidade: 1,
                adicionais: [{ adicionalId: morango.id, quantidade: 1 }],
              },
            ],
          })
          .expect(201);
        adicionalId = morango.id;
      }
      const lista = await api().get('/admin/adicionais').expect(200);
      expect(
        lista.body.find((a: { id: number }) => a.id === adicionalId).vendido,
      ).toBe(true);
      await api().del(`/admin/adicionais/${adicionalId}`).expect(409);
    });
  });
});
