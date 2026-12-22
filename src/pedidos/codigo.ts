import { randomBytes, randomInt } from 'node:crypto';
import { paraLocal } from '../common/fuso.js';

/** RN-22: token do link de acompanhamento, 192 bits aleatórios em base64url (32 caracteres). */
export function gerarToken(): string {
  return randomBytes(24).toString('base64url');
}

/** Código curto falado no balcão/WhatsApp (RA-1234); único por dia local, garantido no banco. */
export function gerarCodigo(): string {
  return `RA-${randomInt(1000, 10_000)}`;
}

/** Dia local da loja como data (meia-noite UTC daquele Y-M-D), para a coluna `dia` (@db.Date). */
export function diaLocal(instante: Date): Date {
  const l = paraLocal(instante);
  return new Date(Date.UTC(l.ano, l.mes - 1, l.dia));
}

const DIAS_SEMANA = [
  'domingo',
  'segunda',
  'terça',
  'quarta',
  'quinta',
  'sexta',
  'sábado',
];

/** "hoje às 14:00", "amanhã às 14:00" ou "quarta às 14:00" (RN-15). */
export function descreverAbertura(agora: Date, abertura: Date): string {
  const a = paraLocal(abertura);
  const hoje = diaLocal(agora).getTime();
  const dias = Math.round((diaLocal(abertura).getTime() - hoje) / 86_400_000);
  const hora = `${String(Math.floor(a.minutos / 60)).padStart(2, '0')}:${String(a.minutos % 60).padStart(2, '0')}`;
  const quando =
    dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : DIAS_SEMANA[a.diaSemana];
  return `${quando} às ${hora}`;
}
