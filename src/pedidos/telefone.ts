/**
 * RN-31: WhatsApp brasileiro normalizado em E.164 (+55DDNNNNNNNNN).
 * Aceita máscara, espaços, +55 ou 0 na frente. Celular (11 dígitos) precisa começar com 9;
 * fixo (10 dígitos) é aceito porque há lojas/clientes com WhatsApp Business em fixo.
 */
export function normalizarTelefone(entrada: string): string | null {
  let d = entrada.replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55'))
    d = d.slice(2);
  if ((d.length === 11 || d.length === 12) && d.startsWith('0')) d = d.slice(1);
  if (d.length !== 10 && d.length !== 11) return null;

  const ddd = Number(d.slice(0, 2));
  if (ddd < 11 || ddd > 99 || d[1] === '0') return null;
  if (d.length === 11 && d[2] !== '9') return null;
  if (d.length === 10 && !/[2-5]/.test(d[2])) return null;
  return `+55${d}`;
}
