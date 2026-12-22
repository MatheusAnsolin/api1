export class HealthDto {
  /** Sempre "ok" quando o processo responde. */
  status!: 'ok';
}

export class ReadinessDto {
  status!: 'ok';
  /** "ok" quando o banco respondeu a um SELECT 1. */
  db!: 'ok';
}
