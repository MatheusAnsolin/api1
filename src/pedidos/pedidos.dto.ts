import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const MODALIDADES = ['ENTREGA', 'RETIRADA'] as const;
export type ModalidadeDto = (typeof MODALIDADES)[number];

export const FORMAS_PAGAMENTO = [
  'PIX_AGORA',
  'PIX_NO_RECEBIMENTO',
  'CARTAO_NO_RECEBIMENTO',
  'DINHEIRO_NO_RECEBIMENTO',
] as const;
export type FormaPagamentoDto = (typeof FORMAS_PAGAMENTO)[number];

export const STATUS_PEDIDO = [
  'AGUARDANDO_PAGAMENTO',
  'RECEBIDO',
  'ACEITO',
  'EM_PREPARO',
  'SAIU_PARA_ENTREGA',
  'PRONTO_PARA_RETIRADA',
  'CONCLUIDO',
  'EXPIRADO',
  'RECUSADO',
  'CANCELADO',
] as const;
export type StatusPedidoDto = (typeof STATUS_PEDIDO)[number];

// ───────────── Entrada ─────────────
// Os DTOs de entrada checam só a forma (400). Regras de negócio são do serviço (422).
// Não há campo de preço: valores vêm sempre do cardápio vigente (RN-10).

export class AdicionalEscolhidoDto {
  @IsInt()
  adicionalId!: number;

  @IsInt()
  @Min(1)
  @Max(20)
  quantidade!: number;
}

export class ItemPedidoEntradaDto {
  @IsInt()
  produtoId!: number;

  @IsInt()
  @Min(1)
  @Max(50)
  quantidade!: number;

  /** Caldas, extras e acompanhamentos; o servidor classifica pelo cardápio. */
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => AdicionalEscolhidoDto)
  adicionais!: AdicionalEscolhidoDto[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  observacao?: string;
}

export class ClienteDto {
  @IsString()
  @MaxLength(80)
  nome!: string;

  /** WhatsApp com DDD, com ou sem máscara. */
  @IsString()
  @MaxLength(30)
  telefone!: string;
}

export class EnderecoEntradaDto {
  @IsString()
  @MaxLength(9)
  cep!: string;

  @IsString()
  @MaxLength(120)
  rua!: string;

  @IsString()
  @MaxLength(20)
  numero!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  complemento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  referencia?: string;

  /** Bairro atendido (de `GET /cep/:cep` ou escolhido em `GET /bairros`). */
  @IsInt()
  bairroId!: number;
}

export class CriarPedidoDto {
  @ApiProperty({ enum: MODALIDADES })
  @IsIn(MODALIDADES)
  modalidade!: ModalidadeDto;

  @ApiProperty({ enum: FORMAS_PAGAMENTO })
  @IsIn(FORMAS_PAGAMENTO)
  formaPagamento!: FormaPagamentoDto;

  /** Só para dinheiro: valor da nota para troco (RN-35). */
  @IsOptional()
  @IsInt()
  @Min(1)
  trocoParaCentavos?: number;

  @ValidateNested()
  @Type(() => ClienteDto)
  cliente!: ClienteDto;

  /** Obrigatório na entrega. */
  @IsOptional()
  @ValidateNested()
  @Type(() => EnderecoEntradaDto)
  endereco?: EnderecoEntradaDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ItemPedidoEntradaDto)
  itens!: ItemPedidoEntradaDto[];
}

// ───────────── Saída ─────────────

export class ErroCampoDto {
  /** Caminho do campo, ex.: `cliente.telefone`, `itens[0].adicionais`. */
  campo!: string;
  mensagem!: string;
}

/** Corpo das respostas 422 de regra de negócio. */
export class ErroRegraDto {
  statusCode!: number;
  error!: string;
  /** Primeira mensagem, pronta para exibir. */
  message!: string;
  erros!: ErroCampoDto[];
}

export class PedidoCriadoDto {
  /** Código curto para falar com a loja, ex.: RA-4821. */
  codigo!: string;
  /** Token do link de acompanhamento (`/acompanhar/:token`). */
  token!: string;
  @ApiProperty({ enum: STATUS_PEDIDO })
  status!: StatusPedidoDto;
  subtotalCentavos!: number;
  descontoCentavos!: number;
  taxaEntregaCentavos!: number;
  totalCentavos!: number;
  /** "Pix copia e cola" (BR Code), só com Pix agora. */
  @ApiProperty({ type: String, nullable: true })
  pixPayload!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pagamentoExpiraEm!: string | null;
}

export class AdicionalAcompanhamentoDto {
  @ApiProperty({ enum: ['CALDA', 'EXTRA', 'ACOMPANHAMENTO'] })
  tipo!: 'CALDA' | 'EXTRA' | 'ACOMPANHAMENTO';
  nome!: string;
  quantidade!: number;
  precoCentavos!: number;
}

export class ItemAcompanhamentoDto {
  produtoNome!: string;
  quantidade!: number;
  precoUnitarioCentavos!: number;
  subtotalCentavos!: number;
  @ApiProperty({ type: String, nullable: true })
  observacao!: string | null;
  adicionais!: AdicionalAcompanhamentoDto[];
}

export class EventoStatusDto {
  @ApiProperty({ enum: STATUS_PEDIDO })
  status!: StatusPedidoDto;
  @ApiProperty({ type: String, format: 'date-time' })
  em!: string;
  /** Motivo de recusa ou cancelamento. */
  @ApiProperty({ type: String, nullable: true })
  motivo!: string | null;
}

/** Visão do cliente (CA-14). Sem telefone nem endereço: quem tem o link não vê dados pessoais. */
export class PedidoAcompanhamentoDto {
  codigo!: string;
  @ApiProperty({ enum: STATUS_PEDIDO })
  status!: StatusPedidoDto;
  @ApiProperty({ enum: MODALIDADES })
  modalidade!: ModalidadeDto;
  @ApiProperty({ enum: FORMAS_PAGAMENTO })
  formaPagamento!: FormaPagamentoDto;
  @ApiProperty({ type: Number, nullable: true })
  trocoParaCentavos!: number | null;
  itens!: ItemAcompanhamentoDto[];
  subtotalCentavos!: number;
  descontoCentavos!: number;
  taxaEntregaCentavos!: number;
  totalCentavos!: number;
  /** Só enquanto aguarda o pagamento. */
  @ApiProperty({ type: String, nullable: true })
  pixPayload!: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pagamentoExpiraEm!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  criadoEm!: string;
  historico!: EventoStatusDto[];
}
