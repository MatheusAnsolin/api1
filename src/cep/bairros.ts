/** Casamento de nomes de bairro (ADR 0010): sem acento, sem caixa, sem pontuação, espaços colapsados. */
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface BairroCasavel {
  id: number;
  nome: string;
  sinonimos: string[];
}

/** Devolve o bairro atendido cujo nome ou sinônimo corresponde ao bairro informado. */
export function casarBairro<T extends BairroCasavel>(
  bairro: string,
  atendidos: T[],
): T | null {
  const alvo = normalizarNome(bairro);
  if (!alvo) return null;
  return (
    atendidos.find((b) =>
      [b.nome, ...b.sinonimos].some((n) => normalizarNome(n) === alvo),
    ) ?? null
  );
}

/** CEP com 8 dígitos (aceita "01310-100"). */
export function normalizarCep(cep: string): string | null {
  const digitos = cep.replace(/\D/g, '');
  return digitos.length === 8 ? digitos : null;
}
