import type { ModalidadeDto, StatusPedidoDto } from './pedidos.dto.js';

/**
 * RN-20, RN-21, RN-24: ciclo de status do pedido, do ponto de vista da loja.
 * `EXPIRADO` só é atingido pelo sistema (RN-25), nunca por ação manual.
 */
const SEGUINTES: Record<StatusPedidoDto, readonly StatusPedidoDto[]> = {
  AGUARDANDO_PAGAMENTO: ['RECEBIDO', 'CANCELADO'], // RECEBIDO = "pagamento confirmado"
  RECEBIDO: ['ACEITO', 'RECUSADO', 'CANCELADO'],
  ACEITO: ['EM_PREPARO', 'CANCELADO'],
  EM_PREPARO: ['SAIU_PARA_ENTREGA', 'PRONTO_PARA_RETIRADA', 'CANCELADO'],
  SAIU_PARA_ENTREGA: ['CONCLUIDO', 'CANCELADO'],
  PRONTO_PARA_RETIRADA: ['CONCLUIDO', 'CANCELADO'],
  CONCLUIDO: [],
  EXPIRADO: [],
  RECUSADO: [],
  CANCELADO: [],
};

export const STATUS_FINAIS: readonly StatusPedidoDto[] = [
  'CONCLUIDO',
  'EXPIRADO',
  'RECUSADO',
  'CANCELADO',
];

const EXIGEM_MOTIVO: readonly StatusPedidoDto[] = ['RECUSADO', 'CANCELADO'];

/** Próximos status possíveis para a loja (o painel desenha um botão para cada). */
export function proximosStatus(
  atual: StatusPedidoDto,
  modalidade: ModalidadeDto,
): StatusPedidoDto[] {
  return SEGUINTES[atual].filter(
    (s) =>
      !(s === 'SAIU_PARA_ENTREGA' && modalidade !== 'ENTREGA') &&
      !(s === 'PRONTO_PARA_RETIRADA' && modalidade !== 'RETIRADA'),
  );
}

export type ProblemaTransicao =
  'TRANSICAO_INVALIDA' | 'MOTIVO_OBRIGATORIO' | null;

export function validarTransicao(
  de: StatusPedidoDto,
  para: StatusPedidoDto,
  modalidade: ModalidadeDto,
  motivo: string | undefined,
): ProblemaTransicao {
  if (!proximosStatus(de, modalidade).includes(para))
    return 'TRANSICAO_INVALIDA';
  if (EXIGEM_MOTIVO.includes(para) && !motivo?.trim())
    return 'MOTIVO_OBRIGATORIO';
  return null;
}
