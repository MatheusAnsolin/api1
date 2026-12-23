/**
 * Regras puras do CRUD do cardápio no painel (CA-33, ADR 0012).
 */

/**
 * Endereço de imagem aceito na v1: só a galeria fixa do web (`/img/<nome>.webp|png|jpg`).
 * O banco guarda o endereço, não o arquivo: o upload da v1.1 só amplia esta regra (`/uploads/...`).
 */
export const PADRAO_IMAGEM_URL = /^\/img\/[a-z0-9][a-z0-9-]*\.(webp|png|jpg)$/;

/** Calda e acompanhamento são grátis (RN-06); só extra tem preço. */
export function precoPermitido(
  tipo: 'CALDA' | 'EXTRA' | 'ACOMPANHAMENTO',
  precoCentavos: number,
): boolean {
  return tipo === 'EXTRA' || precoCentavos === 0;
}

/**
 * A nova ordem precisa conter exatamente os mesmos itens do grupo, cada um uma vez.
 * Devolve a mensagem de erro, ou `null` se a lista é válida.
 */
export function validarNovaOrdem(
  idsDoGrupo: readonly number[],
  novaOrdem: readonly number[],
): string | null {
  if (new Set(novaOrdem).size !== novaOrdem.length) {
    return 'A nova ordem tem itens repetidos';
  }
  const grupo = new Set(idsDoGrupo);
  const mesmoConjunto =
    novaOrdem.length === grupo.size && novaOrdem.every((id) => grupo.has(id));
  return mesmoConjunto
    ? null
    : 'A nova ordem precisa listar todos os itens do grupo, e só eles';
}
