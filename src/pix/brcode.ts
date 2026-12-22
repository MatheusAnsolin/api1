/**
 * Pix "copia e cola" (BR Code, padrão EMV-MPM do Banco Central), sem gateway (ADR 0005/0008).
 * Gera o payload estático com valor e identificador do pedido; o front desenha o QR Code dele.
 */

export interface DadosPix {
  chave: string;
  nomeRecebedor: string;
  cidadeRecebedor: string;
  valorCentavos: number;
  /** Identificador da transação (só A–Z, a–z, 0–9; até 25). Ex.: código do pedido sem hífen. */
  txid: string;
}

const campo = (id: string, valor: string): string => {
  if (valor.length > 99)
    throw new Error(`Campo ${id} do BR Code excede 99 caracteres`);
  return id + String(valor.length).padStart(2, '0') + valor;
};

/** Remove acentos e caracteres fora do conjunto aceito, em maiúsculas, limitado a `max`. */
export function normalizarTexto(texto: string, max: number): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, max);
}

/** CRC16-CCITT-FALSE (polinômio 0x1021, inicial 0xFFFF), em 4 dígitos hexadecimais maiúsculos. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(payload, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function gerarPayloadPix(d: DadosPix): string {
  if (!Number.isInteger(d.valorCentavos) || d.valorCentavos <= 0) {
    throw new Error('Valor do Pix deve ser um inteiro positivo em centavos');
  }
  const txid = d.txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const nome = normalizarTexto(d.nomeRecebedor, 25);
  const cidade = normalizarTexto(d.cidadeRecebedor, 15);
  if (!nome || !cidade)
    throw new Error('Nome e cidade do recebedor Pix são obrigatórios');

  const contaPix = campo('00', 'br.gov.bcb.pix') + campo('01', d.chave.trim());
  const valor = (d.valorCentavos / 100).toFixed(2);

  const semCrc =
    campo('00', '01') +
    campo('26', contaPix) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', valor) +
    campo('58', 'BR') +
    campo('59', nome) +
    campo('60', cidade) +
    campo('62', campo('05', txid)) +
    '6304';
  return semCrc + crc16(semCrc);
}

/** Lê um payload EMV em mapa id → valor (subcampos de 26 e 62 com prefixo, ex.: "26.01"). */
export function lerPayloadPix(payload: string): Record<string, string> {
  const ler = (texto: string, prefixo = ''): Record<string, string> => {
    const out: Record<string, string> = {};
    let i = 0;
    while (i < texto.length) {
      const id = texto.slice(i, i + 2);
      const tamanho = Number(texto.slice(i + 2, i + 4));
      const valor = texto.slice(i + 4, i + 4 + tamanho);
      out[prefixo + id] = valor;
      if (!prefixo && (id === '26' || id === '62'))
        Object.assign(out, ler(valor, `${id}.`));
      i += 4 + tamanho;
    }
    return out;
  };
  return ler(payload);
}

/** Valida o CRC de um payload completo. */
export function crcValido(payload: string): boolean {
  return crc16(payload.slice(0, -4)) === payload.slice(-4);
}

export type TipoChavePix = 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'ALEATORIA';

/** Identifica o tipo da chave Pix, ou null se o formato for inválido (usado na configuração, CA-34). */
export function tipoChavePix(chave: string): TipoChavePix | null {
  const c = chave.trim();
  if (/^\d{11}$/.test(c)) return 'CPF';
  if (/^\d{14}$/.test(c)) return 'CNPJ';
  if (/^\+55\d{10,11}$/.test(c)) return 'TELEFONE';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) && c.length <= 77) return 'EMAIL';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c))
    return 'ALEATORIA';
  return null;
}
