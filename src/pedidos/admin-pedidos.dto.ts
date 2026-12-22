import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  FORMAS_PAGAMENTO,
  ItemAcompanhamentoDto,
  MODALIDADES,
  STATUS_PEDIDO,
  type FormaPagamentoDto,
  type ModalidadeDto,
  type StatusPedidoDto,
} from './pedidos.dto.js';

export class FiltroPedidosDto {
  /** Status desejados (repetir o parâmetro ou separar por vírgula). Padrão: os em andamento. */
  @ApiPropertyOptional({ enum: STATUS_PEDIDO, isArray: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    ([] as unknown[])
      .concat(value)
      .flatMap((v) => String(v).split(','))
      .filter(Boolean),
  )
  @IsArray()
  @IsIn(STATUS_PEDIDO, { each: true })
  status?: StatusPedidoDto[];
}

export class MudarStatusDto {
  @ApiProperty({ enum: STATUS_PEDIDO })
  @IsIn(STATUS_PEDIDO)
  para!: StatusPedidoDto;

  /** Obrigatório para recusa e cancelamento (RN-21). */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  motivo?: string;
}

export class ClienteAdminDto {
  nome!: string;
  /** E.164, para abrir o WhatsApp (RN-33). */
  telefone!: string;
}

export class EnderecoAdminDto {
  @ApiProperty({ type: String, nullable: true })
  cep!: string | null;
  @ApiProperty({ type: String, nullable: true })
  rua!: string | null;
  @ApiProperty({ type: String, nullable: true })
  numero!: string | null;
  @ApiProperty({ type: String, nullable: true })
  complemento!: string | null;
  @ApiProperty({ type: String, nullable: true })
  bairro!: string | null;
  @ApiProperty({ type: String, nullable: true })
  referencia!: string | null;
}

export class EventoStatusAdminDto {
  @ApiProperty({ enum: STATUS_PEDIDO, nullable: true, type: String })
  de!: StatusPedidoDto | null;
  @ApiProperty({ enum: STATUS_PEDIDO })
  para!: StatusPedidoDto;
  @ApiProperty({ type: String, nullable: true })
  motivo!: string | null;
  /** "cliente", "sistema" ou o e-mail de quem mudou (RN-26). */
  autor!: string;
  @ApiProperty({ type: String, format: 'date-time' })
  em!: string;
}

export class PedidoAdminDto {
  id!: string;
  codigo!: string;
  @ApiProperty({ enum: STATUS_PEDIDO })
  status!: StatusPedidoDto;
  /** Ações possíveis agora (um botão por item no painel). */
  @ApiProperty({ enum: STATUS_PEDIDO, isArray: true })
  proximos!: StatusPedidoDto[];
  @ApiProperty({ enum: MODALIDADES })
  modalidade!: ModalidadeDto;
  @ApiProperty({ enum: FORMAS_PAGAMENTO })
  formaPagamento!: FormaPagamentoDto;
  @ApiProperty({ type: Number, nullable: true })
  trocoParaCentavos!: number | null;
  cliente!: ClienteAdminDto;
  @ApiProperty({ type: EnderecoAdminDto, nullable: true })
  endereco!: EnderecoAdminDto | null;
  itens!: ItemAcompanhamentoDto[];
  subtotalCentavos!: number;
  descontoCentavos!: number;
  taxaEntregaCentavos!: number;
  totalCentavos!: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  pagamentoExpiraEm!: string | null;
  @ApiProperty({ type: String, format: 'date-time' })
  criadoEm!: string;
  historico!: EventoStatusAdminDto[];
}
