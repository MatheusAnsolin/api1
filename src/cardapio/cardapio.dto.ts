import { ApiProperty } from '@nestjs/swagger';

export class ProdutoCardapioDto {
  id!: number;
  nome!: string;
  @ApiProperty({ type: String, nullable: true })
  descricao!: string | null;
  precoCentavos!: number;
  /** Máximo de acompanhamentos (extras só contam se `regras.extrasContamNoLimite`). */
  limiteAcompanhamentos!: number;
  @ApiProperty({ type: String, nullable: true })
  imagemUrl!: string | null;
}

export class CategoriaCardapioDto {
  id!: number;
  nome!: string;
  produtos!: ProdutoCardapioDto[];
}

export class CaldaDto {
  id!: number;
  nome!: string;
}

export class ExtraDto {
  id!: number;
  nome!: string;
  precoCentavos!: number;
  @ApiProperty({ type: String, nullable: true })
  imagemUrl!: string | null;
}

export class AcompanhamentoDto {
  id!: number;
  nome!: string;
}

/** Regras de montagem vigentes (o servidor revalida tudo no pedido; o front só espelha). */
export class RegrasMontagemDto {
  extrasContamNoLimite!: boolean;
  maxRepeticaoPorAdicional!: number;
  maxExtrasPorItem!: number;
}

export class CardapioDto {
  categorias!: CategoriaCardapioDto[];
  /** Ordem de exibição na montagem: calda → extras → acompanhamentos (RN-17). */
  caldas!: CaldaDto[];
  extras!: ExtraDto[];
  acompanhamentos!: AcompanhamentoDto[];
  regras!: RegrasMontagemDto;
}
