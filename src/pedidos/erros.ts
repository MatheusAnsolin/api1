import { UnprocessableEntityException } from '@nestjs/common';

/** Um problema de regra de negócio, apontando o campo do formulário quando houver (CA-18). */
export interface ErroRegra {
  campo: string;
  mensagem: string;
}

/** 422 com mensagem legível em pt-BR e a lista de erros por campo. */
export class RegraNegocioException extends UnprocessableEntityException {
  constructor(erros: ErroRegra[]) {
    super({
      statusCode: 422,
      error: 'Unprocessable Entity',
      message: erros[0]?.mensagem ?? 'Pedido inválido',
      erros,
    });
  }
}

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Formata centavos como "R$ 15,00" (espaço normal, para mensagens estáveis). */
export function reais(centavos: number): string {
  return brl.format(centavos / 100).replace(/\s/g, ' ');
}
