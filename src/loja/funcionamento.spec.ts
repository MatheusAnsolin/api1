import { calcularFuncionamento, type FaixaHorario } from './funcionamento.js';

// 14:00–22:00 todos os dias (padrão do seed).
const todosOsDias: FaixaHorario[] = [0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({
  diaSemana,
  inicioMin: 14 * 60,
  fimMin: 22 * 60,
}));

describe('calcularFuncionamento [CA-11, RN-15]', () => {
  it('aberta dentro da faixa, informando quando fecha', () => {
    const s = calcularFuncionamento(
      new Date('2026-12-22T19:00:00-03:00'),
      todosOsDias,
      false,
    );
    expect(s).toMatchObject({ aberta: true, motivo: null });
    expect(s.fechaEm?.toISOString()).toBe('2026-12-23T01:00:00.000Z'); // 22:00 em SP
  });

  it('fechada antes de abrir, com próxima abertura no mesmo dia', () => {
    const s = calcularFuncionamento(
      new Date('2026-12-22T10:00:00-03:00'),
      todosOsDias,
      false,
    );
    expect(s).toMatchObject({ aberta: false, motivo: 'FORA_DO_HORARIO' });
    expect(s.proximaAbertura?.toISOString()).toBe('2026-12-22T17:00:00.000Z'); // 14:00 em SP
  });

  it('o fim da faixa é exclusivo (22:00 já está fechada)', () => {
    const s = calcularFuncionamento(
      new Date('2026-12-22T22:00:00-03:00'),
      todosOsDias,
      false,
    );
    expect(s.aberta).toBe(false);
  });

  it('exemplo da RN-15: terça 22:05 → abre quarta 14:00', () => {
    // 22/12/2026 é uma terça-feira.
    const s = calcularFuncionamento(
      new Date('2026-12-22T22:05:00-03:00'),
      todosOsDias,
      false,
    );
    expect(s.proximaAbertura?.toISOString()).toBe('2026-12-23T17:00:00.000Z');
  });

  it('vira o dia no fuso da loja, não em UTC (23:30 SP já é outro dia em UTC)', () => {
    const soTerca: FaixaHorario[] = [
      { diaSemana: 2, inicioMin: 23 * 60, fimMin: 23 * 60 + 59 },
    ];
    const s = calcularFuncionamento(
      new Date('2026-12-22T23:30:00-03:00'),
      soTerca,
      false,
    );
    expect(s.aberta).toBe(true);
  });

  it('pula dias sem faixa (fechada segunda) e acha a próxima', () => {
    const semSegunda = todosOsDias.filter((f) => f.diaSemana !== 1);
    // domingo 27/12/2026 às 23:00 → segunda fechada → terça 29/12 14:00
    const s = calcularFuncionamento(
      new Date('2026-12-27T23:00:00-03:00'),
      semSegunda,
      false,
    );
    expect(s.proximaAbertura?.toISOString()).toBe('2026-12-29T17:00:00.000Z');
  });

  it('"fechar agora" sobrepõe o horário', () => {
    const s = calcularFuncionamento(
      new Date('2026-12-22T19:00:00-03:00'),
      todosOsDias,
      true,
    );
    expect(s).toEqual({
      aberta: false,
      motivo: 'FECHADA_MANUALMENTE',
      proximaAbertura: null,
      fechaEm: null,
    });
  });

  it('sem horários cadastrados = fechada', () => {
    const s = calcularFuncionamento(
      new Date('2026-12-22T19:00:00-03:00'),
      [],
      false,
    );
    expect(s.motivo).toBe('SEM_HORARIOS');
  });

  it('várias faixas no dia (almoço e noite)', () => {
    const duasFaixas: FaixaHorario[] = [
      { diaSemana: 2, inicioMin: 11 * 60, fimMin: 14 * 60 },
      { diaSemana: 2, inicioMin: 18 * 60, fimMin: 22 * 60 },
    ];
    const s = calcularFuncionamento(
      new Date('2026-12-22T15:00:00-03:00'),
      duasFaixas,
      false,
    );
    expect(s.proximaAbertura?.toISOString()).toBe('2026-12-22T21:00:00.000Z'); // 18:00 SP
  });
});
