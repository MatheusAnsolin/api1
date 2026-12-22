import { deLocal, paraLocal, somarDias } from '../common/fuso.js';

export interface FaixaHorario {
  diaSemana: number;
  inicioMin: number;
  fimMin: number;
}

export type MotivoFechada =
  'FORA_DO_HORARIO' | 'FECHADA_MANUALMENTE' | 'SEM_HORARIOS';

export interface StatusFuncionamento {
  aberta: boolean;
  motivo: MotivoFechada | null;
  /** Próximo início de faixa (só quando fechada por horário). */
  proximaAbertura: Date | null;
  /** Fim da faixa atual (só quando aberta). */
  fechaEm: Date | null;
}

/**
 * RN-15: a loja está aberta se não estiver "fechada agora" e o instante (no fuso da loja)
 * cair numa faixa [início, fim) do dia da semana.
 */
export function calcularFuncionamento(
  agora: Date,
  faixas: FaixaHorario[],
  fechadaManualmente: boolean,
): StatusFuncionamento {
  const local = paraLocal(agora);
  if (fechadaManualmente) {
    return {
      aberta: false,
      motivo: 'FECHADA_MANUALMENTE',
      proximaAbertura: null,
      fechaEm: null,
    };
  }
  if (faixas.length === 0) {
    return {
      aberta: false,
      motivo: 'SEM_HORARIOS',
      proximaAbertura: null,
      fechaEm: null,
    };
  }

  const atual = faixas.find(
    (f) =>
      f.diaSemana === local.diaSemana &&
      local.minutos >= f.inicioMin &&
      local.minutos < f.fimMin,
  );
  if (atual) {
    return {
      aberta: true,
      motivo: null,
      proximaAbertura: null,
      fechaEm: deLocal(local.ano, local.mes, local.dia, atual.fimMin),
    };
  }

  // Procura o próximo início nos próximos 7 dias (hoje incluído, se ainda vai abrir).
  for (let d = 0; d <= 7; d++) {
    const dia = somarDias(local.ano, local.mes, local.dia, d);
    const inicios = faixas
      .filter(
        (f) =>
          f.diaSemana === dia.diaSemana &&
          (d > 0 || f.inicioMin > local.minutos),
      )
      .map((f) => f.inicioMin)
      .sort((a, b) => a - b);
    if (inicios.length > 0) {
      return {
        aberta: false,
        motivo: 'FORA_DO_HORARIO',
        proximaAbertura: deLocal(dia.ano, dia.mes, dia.dia, inicios[0]),
        fechaEm: null,
      };
    }
  }
  return {
    aberta: false,
    motivo: 'SEM_HORARIOS',
    proximaAbertura: null,
    fechaEm: null,
  };
}
