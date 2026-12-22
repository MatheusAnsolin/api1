import { ApiProperty } from '@nestjs/swagger';

export class BairroAtendidoDto {
  id!: number;
  nome!: string;
  taxaCentavos!: number;
}

export class ConsultaCepDto {
  /** false quando o CEP não existe ou o ViaCEP não respondeu: o cliente escolhe o bairro na lista. */
  encontrado!: boolean;
  cep!: string;
  @ApiProperty({ type: String, nullable: true })
  rua!: string | null;
  @ApiProperty({ type: String, nullable: true })
  bairro!: string | null;
  @ApiProperty({ type: String, nullable: true })
  cidade!: string | null;
  @ApiProperty({ type: String, nullable: true })
  uf!: string | null;
  /** false quando a loja configurou cidade/UF de entrega e o CEP é de outra cidade. */
  cidadeAtendida!: boolean;
  @ApiProperty({ type: BairroAtendidoDto, nullable: true })
  bairroAtendido!: BairroAtendidoDto | null;
}

export class BairroPublicoDto extends BairroAtendidoDto {}
