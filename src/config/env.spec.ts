import { validateEnv } from './env.js';

describe('validateEnv', () => {
  it('aplica padrões quando só DATABASE_URL é informada', () => {
    const env = validateEnv({ DATABASE_URL: 'postgresql://x' });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      LOG_LEVEL: 'info',
    });
  });

  it('falha listando as variáveis faltantes', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL é obrigatória/);
  });

  it('JWT_SECRET: padrão local fora de produção; obrigatório e longo em produção', () => {
    expect(
      validateEnv({ DATABASE_URL: 'x' }).JWT_SECRET.length,
    ).toBeGreaterThanOrEqual(32);
    const prod = { DATABASE_URL: 'x', NODE_ENV: 'production' };
    expect(() => validateEnv(prod)).toThrow(/JWT_SECRET é obrigatória/);
    expect(() => validateEnv({ ...prod, JWT_SECRET: 'curto' })).toThrow(
      /32 caracteres/,
    );
    expect(
      validateEnv({ ...prod, JWT_SECRET: 'a'.repeat(32) }).JWT_SECRET,
    ).toBe('a'.repeat(32));
  });

  it('rejeita PORT inválida', () => {
    expect(() => validateEnv({ DATABASE_URL: 'x', PORT: 'abc' })).toThrow(
      /PORT/,
    );
  });
});
