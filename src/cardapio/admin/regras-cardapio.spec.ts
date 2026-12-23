import {
  PADRAO_IMAGEM_URL,
  precoPermitido,
  validarNovaOrdem,
} from './regras-cardapio.js';

describe('regras do CRUD do cardápio [CA-33]', () => {
  it.each([
    ['/img/acai.png', true],
    ['/img/copo-300.webp', true],
    ['/img/x.jpg', true],
    ['https://exemplo.com/a.png', false],
    ['/img/../segredo.png', false],
    ['/img/Acai.png', false],
    ['/img/acai.gif', false],
    ['/uploads/abc.webp', false],
  ])('imagem %s → %s', (url, ok) => {
    expect(PADRAO_IMAGEM_URL.test(url)).toBe(ok);
  });

  it('só extra pode ter preço (RN-06)', () => {
    expect(precoPermitido('EXTRA', 300)).toBe(true);
    expect(precoPermitido('CALDA', 0)).toBe(true);
    expect(precoPermitido('CALDA', 100)).toBe(false);
    expect(precoPermitido('ACOMPANHAMENTO', 50)).toBe(false);
  });

  describe('validarNovaOrdem', () => {
    it('aceita uma permutação completa', () => {
      expect(validarNovaOrdem([1, 2, 3], [3, 1, 2])).toBeNull();
    });
    it('recusa repetidos', () => {
      expect(validarNovaOrdem([1, 2], [1, 1])).toMatch(/repetidos/);
    });
    it('recusa faltando ou sobrando', () => {
      expect(validarNovaOrdem([1, 2, 3], [1, 2])).toMatch(/todos os itens/);
      expect(validarNovaOrdem([1, 2], [1, 2, 9])).toMatch(/todos os itens/);
    });
  });
});
