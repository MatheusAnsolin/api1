import {
  ApiProperty,
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PADRAO_IMAGEM_URL } from './regras-cardapio.js';

export const TIPOS_ADICIONAL = ['CALDA', 'EXTRA', 'ACOMPANHAMENTO'] as const;
export type TipoAdicionalDto = (typeof TIPOS_ADICIONAL)[number];

const aparar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const MENSAGEM_IMAGEM =
  'Imagem inválida: escolha uma da galeria (/img/<nome>.webp, .png ou .jpg)';

// ───────────── Entrada ─────────────

export class SalvarCategoriaDto {
  @Transform(aparar)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  nome!: string;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

export class AtualizarCategoriaDto extends PartialType(SalvarCategoriaDto) {}

export class SalvarProdutoDto {
  @IsInt()
  categoriaId!: number;

  @Transform(aparar)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  nome!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  descricao?: string | null;

  /** Centavos, inteiro ≥ 0. */
  @IsInt()
  @Min(0)
  precoCentavos!: number;

  /** RN-02: máximo de acompanhamentos grátis. */
  @IsInt()
  @Min(0)
  limiteAcompanhamentos!: number;

  /** `null` = sem foto (placeholder no web). Só a galeria fixa na v1 (ADR 0012). */
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '/img/acai.png',
  })
  @IsOptional()
  @Matches(PADRAO_IMAGEM_URL, { message: MENSAGEM_IMAGEM })
  imagemUrl?: string | null;

  /** `false` = esgotado/pausado: some do cardápio do cliente (RN-08). */
  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

export class AtualizarProdutoDto extends PartialType(SalvarProdutoDto) {}

export class SalvarAdicionalDto {
  @ApiProperty({ enum: TIPOS_ADICIONAL })
  @IsIn(TIPOS_ADICIONAL)
  tipo!: TipoAdicionalDto;

  @Transform(aparar)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  nome!: string;

  /** Só extra tem preço; calda e acompanhamento são grátis (RN-06). Padrão: 0. */
  @IsOptional()
  @IsInt()
  @Min(0)
  precoCentavos?: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: '/img/morango.png',
  })
  @IsOptional()
  @Matches(PADRAO_IMAGEM_URL, { message: MENSAGEM_IMAGEM })
  imagemUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

/** O tipo não muda depois de criado (calda não vira extra): crie outro item. */
export class AtualizarAdicionalDto extends PartialType(
  OmitType(SalvarAdicionalDto, ['tipo'] as const),
) {}

export class NovaOrdemDto {
  /** Todos os itens do grupo, na nova ordem de exibição (RN-17). */
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  ids!: number[];
}

export class FiltroProdutosDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => Number(value))
  @IsInt()
  categoriaId?: number;
}

export class FiltroAdicionaisDto {
  @ApiPropertyOptional({ enum: TIPOS_ADICIONAL })
  @IsOptional()
  @IsIn(TIPOS_ADICIONAL)
  tipo?: TipoAdicionalDto;
}

// ───────────── Saída ─────────────

export class CategoriaAdminDto {
  id!: number;
  nome!: string;
  ordem!: number;
  ativo!: boolean;
  /** Produtos na categoria, ativos ou não (só a categoria vazia pode ser excluída). */
  totalProdutos!: number;
}

export class ProdutoAdminDto {
  id!: number;
  categoriaId!: number;
  nome!: string;
  @ApiProperty({ type: String, nullable: true })
  descricao!: string | null;
  precoCentavos!: number;
  limiteAcompanhamentos!: number;
  @ApiProperty({ type: String, nullable: true })
  imagemUrl!: string | null;
  ordem!: number;
  ativo!: boolean;
  /** Já apareceu em algum pedido: não pode ser excluído, só desativado. */
  vendido!: boolean;
}

export class AdicionalAdminDto {
  id!: number;
  @ApiProperty({ enum: TIPOS_ADICIONAL })
  tipo!: TipoAdicionalDto;
  nome!: string;
  precoCentavos!: number;
  @ApiProperty({ type: String, nullable: true })
  imagemUrl!: string | null;
  ordem!: number;
  ativo!: boolean;
  /** Já apareceu em algum pedido: não pode ser excluído, só desativado. */
  vendido!: boolean;
}
