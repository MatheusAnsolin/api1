/** Utilidades de data no fuso da loja. Instantes sempre em UTC; regras de calendário em America/Sao_Paulo. */
export const FUSO_LOJA = 'America/Sao_Paulo';

export interface DataLocal {
  ano: number;
  mes: number; // 1-12
  dia: number;
  diaSemana: number; // 0 = domingo
  minutos: number; // minutos desde 00:00
}

const DIAS: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const formatador = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_LOJA,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

export function paraLocal(instante: Date): DataLocal {
  const partes = Object.fromEntries(
    formatador.formatToParts(instante).map((p) => [p.type, p.value]),
  );
  return {
    ano: Number(partes.year),
    mes: Number(partes.month),
    dia: Number(partes.day),
    diaSemana: DIAS[partes.weekday],
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
  };
}

/** Converte data local da loja (ano/mês/dia + minutos) para o instante UTC correspondente. */
export function deLocal(
  ano: number,
  mes: number,
  dia: number,
  minutos: number,
): Date {
  const ingenuo = Date.UTC(
    ano,
    mes - 1,
    dia,
    Math.floor(minutos / 60),
    minutos % 60,
  );
  // O deslocamento do fuso naquele instante: diferença entre o "relógio local" e o UTC.
  const deslocamento = (instante: number): number => {
    const l = paraLocal(new Date(instante));
    return (
      Date.UTC(
        l.ano,
        l.mes - 1,
        l.dia,
        Math.floor(l.minutos / 60),
        l.minutos % 60,
      ) - instante
    );
  };
  let resultado = ingenuo - deslocamento(ingenuo);
  resultado = ingenuo - deslocamento(resultado);
  return new Date(resultado);
}

/** Soma dias a uma data local (calendário gregoriano, sem depender de fuso). */
export function somarDias(ano: number, mes: number, dia: number, dias: number) {
  const d = new Date(Date.UTC(ano, mes - 1, dia + dias));
  return {
    ano: d.getUTCFullYear(),
    mes: d.getUTCMonth() + 1,
    dia: d.getUTCDate(),
    diaSemana: d.getUTCDay(),
  };
}
