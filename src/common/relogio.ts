import { Injectable } from '@nestjs/common';

/** Fonte de "agora" injetável, para testes com relógio controlado. */
@Injectable()
export class Relogio {
  agora(): Date {
    return new Date();
  }
}

/** Relógio fixo para testes: `new RelogioFixo('2026-12-22T19:00:00-03:00')`. */
export class RelogioFixo extends Relogio {
  private instante: Date;

  constructor(instante: string | Date) {
    super();
    this.instante = new Date(instante);
  }

  override agora(): Date {
    return new Date(this.instante);
  }

  definir(instante: string | Date): void {
    this.instante = new Date(instante);
  }

  avancarMinutos(minutos: number): void {
    this.instante = new Date(this.instante.getTime() + minutos * 60_000);
  }
}
