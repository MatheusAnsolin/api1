import { STATUS_PEDIDO, type StatusPedidoDto } from './pedidos.dto.js';
import { proximosStatus, validarTransicao } from './transicoes.js';

/** Matriz completa (CA-31): para cada par (de → para) e modalidade, o que é permitido. */
const PERMITIDAS: Record<'ENTREGA' | 'RETIRADA', string[]> = {
  ENTREGA: [
    'AGUARDANDO_PAGAMENTO→RECEBIDO',
    'AGUARDANDO_PAGAMENTO→CANCELADO',
    'RECEBIDO→ACEITO',
    'RECEBIDO→RECUSADO',
    'RECEBIDO→CANCELADO',
    'ACEITO→EM_PREPARO',
    'ACEITO→CANCELADO',
    'EM_PREPARO→SAIU_PARA_ENTREGA',
    'EM_PREPARO→CANCELADO',
    'SAIU_PARA_ENTREGA→CONCLUIDO',
    'SAIU_PARA_ENTREGA→CANCELADO',
    'PRONTO_PARA_RETIRADA→CONCLUIDO', // inalcançável na entrega, mas a aresta existe
    'PRONTO_PARA_RETIRADA→CANCELADO',
  ],
  RETIRADA: [
    'AGUARDANDO_PAGAMENTO→RECEBIDO',
    'AGUARDANDO_PAGAMENTO→CANCELADO',
    'RECEBIDO→ACEITO',
    'RECEBIDO→RECUSADO',
    'RECEBIDO→CANCELADO',
    'ACEITO→EM_PREPARO',
    'ACEITO→CANCELADO',
    'EM_PREPARO→PRONTO_PARA_RETIRADA',
    'EM_PREPARO→CANCELADO',
    'SAIU_PARA_ENTREGA→CONCLUIDO',
    'SAIU_PARA_ENTREGA→CANCELADO',
    'PRONTO_PARA_RETIRADA→CONCLUIDO',
    'PRONTO_PARA_RETIRADA→CANCELADO',
  ],
};

describe('transições de status [CA-31, RN-20]', () => {
  for (const modalidade of ['ENTREGA', 'RETIRADA'] as const) {
    const pares = STATUS_PEDIDO.flatMap((de) =>
      STATUS_PEDIDO.map((para): [StatusPedidoDto, StatusPedidoDto] => [
        de,
        para,
      ]),
    );
    it.each(pares)(`${modalidade}: %s → %s`, (de, para) => {
      const permitida = PERMITIDAS[modalidade].includes(`${de}→${para}`);
      const r = validarTransicao(de, para, modalidade, 'motivo qualquer');
      expect(r).toBe(permitida ? null : 'TRANSICAO_INVALIDA');
    });
  }

  it('EXPIRADO nunca é manual (RN-25)', () => {
    expect(
      validarTransicao('AGUARDANDO_PAGAMENTO', 'EXPIRADO', 'ENTREGA', 'x'),
    ).toBe('TRANSICAO_INVALIDA');
  });

  it('recusa e cancelamento exigem motivo (RN-21)', () => {
    expect(validarTransicao('RECEBIDO', 'RECUSADO', 'ENTREGA', '  ')).toBe(
      'MOTIVO_OBRIGATORIO',
    );
    expect(validarTransicao('ACEITO', 'CANCELADO', 'ENTREGA', undefined)).toBe(
      'MOTIVO_OBRIGATORIO',
    );
    expect(
      validarTransicao('RECEBIDO', 'ACEITO', 'ENTREGA', undefined),
    ).toBeNull();
  });

  it('próximos status por modalidade (botões do painel)', () => {
    expect(proximosStatus('EM_PREPARO', 'ENTREGA')).toEqual([
      'SAIU_PARA_ENTREGA',
      'CANCELADO',
    ]);
    expect(proximosStatus('EM_PREPARO', 'RETIRADA')).toEqual([
      'PRONTO_PARA_RETIRADA',
      'CANCELADO',
    ]);
    expect(proximosStatus('CONCLUIDO', 'ENTREGA')).toEqual([]);
  });
});
