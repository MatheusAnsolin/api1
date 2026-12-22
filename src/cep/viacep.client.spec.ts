import { afterEach, vi } from 'vitest';
import { casarBairro, normalizarCep } from './bairros.js';
import { ViaCepClient } from './viacep.client.js';

afterEach(() => vi.unstubAllGlobals());

const resposta = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status });

describe('ViaCepClient [CA-21]', () => {
  it('mapeia o endereço e usa cache na segunda consulta', async () => {
    const fetch = vi.fn().mockResolvedValue(
      resposta({
        logradouro: 'Rua A',
        bairro: 'Centro',
        localidade: 'São Paulo',
        uf: 'SP',
      }),
    );
    vi.stubGlobal('fetch', fetch);
    const client = new ViaCepClient();
    const a = await client.buscar('01001000');
    const b = await client.buscar('01001000');
    expect(a).toEqual({
      cep: '01001000',
      rua: 'Rua A',
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
    });
    expect(b).toEqual(a);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('CEP inexistente → null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(resposta({ erro: 'true' })),
    );
    expect(await new ViaCepClient().buscar('99999999')).toBeNull();
  });

  it('timeout ou rede fora → null, sem lançar', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValue(new DOMException('tempo esgotado', 'TimeoutError')),
    );
    expect(await new ViaCepClient().buscar('01001000')).toBeNull();
  });

  it('erro HTTP → null e não guarda em cache', async () => {
    const fetch = vi.fn().mockResolvedValue(resposta({}, 503));
    vi.stubGlobal('fetch', fetch);
    const client = new ViaCepClient();
    await client.buscar('01001000');
    await client.buscar('01001000');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('casarBairro [RN-19]', () => {
  const atendidos = [
    { id: 1, nome: 'Centro', sinonimos: [] },
    { id: 2, nome: 'Jardim Primavera', sinonimos: ['Jd. Primavera'] },
  ];

  it.each([
    ['Centro', 1],
    ['CENTRO', 1],
    ['Jardim  Primavera', 2],
    ['Jd. Primavera', 2],
    ['Jd Primavera', 2],
    ['Jardim Primavéra', 2],
    ['Vila Nova', null],
    ['', null],
  ])('"%s" → %s', (bairro, id) => {
    expect(casarBairro(bairro, atendidos)?.id ?? null).toBe(id);
  });

  it('normaliza CEP', () => {
    expect(normalizarCep('01310-100')).toBe('01310100');
    expect(normalizarCep('123')).toBeNull();
  });
});
