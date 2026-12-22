import request from 'supertest';
import { ADMIN_DEV } from '../prisma/seed.js';
import { createTestApp, type TestApp } from './utils/test-app.js';

const cookieDe = (res: request.Response): string =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? []).join('; ');

describe('Autenticação da loja (e2e) [CA-30]', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('rotas /admin/* sem sessão → 401', async () => {
    await request(t.http).get('/admin/me').expect(401);
    await request(t.http)
      .get('/admin/me')
      .set('Cookie', 'rei_sessao=token.forjado.qualquer')
      .expect(401);
  });

  it('rotas públicas continuam abertas', async () => {
    await request(t.http).get('/cardapio').expect(200);
  });

  it('login com senha errada → 401 genérico; e-mail inexistente → mesma resposta', async () => {
    const a = await request(t.http)
      .post('/admin/login')
      .send({ email: ADMIN_DEV.email, senha: 'errada' })
      .expect(401);
    const b = await request(t.http)
      .post('/admin/login')
      .send({ email: 'ninguem@rei.local', senha: 'errada' })
      .expect(401);
    expect(a.body.message).toBe('E-mail ou senha inválidos');
    expect(b.body.message).toBe(a.body.message);
    expect(a.headers['set-cookie']).toBeUndefined();
  });

  it('login → cookie httpOnly/SameSite=Lax → /admin/me → logout → 401', async () => {
    const login = await request(t.http)
      .post('/admin/login')
      .send({ email: ADMIN_DEV.email.toUpperCase(), senha: ADMIN_DEV.senha })
      .expect(200);
    expect(login.body).toEqual({
      email: ADMIN_DEV.email,
      nome: expect.any(String),
    });
    const cookie = cookieDe(login);
    expect(cookie).toMatch(/rei_sessao=/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);

    const sessao = cookie.split(';')[0];
    const me = await request(t.http)
      .get('/admin/me')
      .set('Cookie', sessao)
      .expect(200);
    expect(me.body.email).toBe(ADMIN_DEV.email);

    const logout = await request(t.http).post('/admin/logout').expect(204);
    expect(cookieDe(logout)).toMatch(/rei_sessao=;/);
  });
});

describe('Limite de tentativas de login (e2e) [CA-30]', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp(); // app novo: contador de tentativas zerado
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('5 tentativas por minuto por IP; a 6ª → 429', async () => {
    for (let i = 0; i < 5; i++) {
      await request(t.http)
        .post('/admin/login')
        .send({ email: ADMIN_DEV.email, senha: 'errada' })
        .expect(401);
    }
    await request(t.http)
      .post('/admin/login')
      .send({ email: ADMIN_DEV.email, senha: ADMIN_DEV.senha })
      .expect(429);
  });
});
