import { ApiProperty } from '@nestjs/swagger';

export class LojaStatusDto {
  nomeLoja!: string;
  aberta!: boolean;

  @ApiProperty({
    enum: ['FORA_DO_HORARIO', 'FECHADA_MANUALMENTE', 'SEM_HORARIOS'],
    nullable: true,
    type: String,
  })
  motivo!: 'FORA_DO_HORARIO' | 'FECHADA_MANUALMENTE' | 'SEM_HORARIOS' | null;

  /** Próxima abertura (ISO 8601), quando fechada por horário. */
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  proximaAbertura!: string | null;

  /** Fim da faixa atual (ISO 8601), quando aberta. */
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  fechaEm!: string | null;
}
