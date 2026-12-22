import {
  crc16,
  crcValido,
  gerarPayloadPix,
  lerPayloadPix,
  normalizarTexto,
  tipoChavePix,
} from './brcode.js';

describe('BR Code Pix [CA-13, RN-34]', () => {
  it('CRC16 confere com o exemplo do manual do BR Code (Banco Central)', () => {
    const exemplo =
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000' +
      '5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
    expect(crc16(exemplo)).toBe('1D3D');
  });

  it('monta o payload com chave, valor, recebedor e txid, com CRC válido', () => {
    const payload = gerarPayloadPix({
      chave: 'pix@reidoacai.exemplo',
      nomeRecebedor: 'Rei do Açaí',
      cidadeRecebedor: 'São Paulo',
      valorCentavos: 4680,
      txid: 'RA-4821',
    });

    // montado à mão, campo a campo (id + tamanho + valor)
    const esperadoSemCrc =
      '000201' +
      '2643' +
      '0014br.gov.bcb.pix' +
      '0121pix@reidoacai.exemplo' +
      '52040000' +
      '5303986' +
      '540546.80' +
      '5802BR' +
      '5911REI DO ACAI' +
      '6009SAO PAULO' +
      '6210' +
      '0506RA4821' +
      '6304';
    expect(payload).toBe(esperadoSemCrc + crc16(esperadoSemCrc));
    expect(crcValido(payload)).toBe(true);
  });

  it('ida e volta: o payload lido devolve os campos', () => {
    const payload = gerarPayloadPix({
      chave: '12345678000195',
      nomeRecebedor: 'Rei do Açaí Ltda com um nome bem comprido demais',
      cidadeRecebedor: 'Ribeirão das Neves Grande',
      valorCentavos: 1300,
      txid: 'RA-0001',
    });
    const campos = lerPayloadPix(payload);
    expect(campos['26.00']).toBe('br.gov.bcb.pix');
    expect(campos['26.01']).toBe('12345678000195');
    expect(campos['54']).toBe('13.00');
    expect(campos['59']).toHaveLength(25);
    expect(campos['60']).toBe('RIBEIRAO DAS NE');
    expect(campos['62.05']).toBe('RA0001');
    expect(crcValido(payload)).toBe(true);
  });

  it('rejeita valor inválido', () => {
    const base = {
      chave: 'a@b.co',
      nomeRecebedor: 'X',
      cidadeRecebedor: 'Y',
      txid: 'A',
    };
    expect(() => gerarPayloadPix({ ...base, valorCentavos: 0 })).toThrow();
    expect(() => gerarPayloadPix({ ...base, valorCentavos: 10.5 })).toThrow();
  });

  it('normaliza texto do recebedor', () => {
    expect(normalizarTexto('  Açaí & Cia.  ', 25)).toBe('ACAI CIA');
  });

  it.each([
    ['12345678901', 'CPF'],
    ['12345678000195', 'CNPJ'],
    ['+5511987654321', 'TELEFONE'],
    ['loja@exemplo.com', 'EMAIL'],
    ['123e4567-e12b-12d1-a456-426655440000', 'ALEATORIA'],
    ['11 98765-4321', null],
    ['', null],
  ])('tipo da chave %s → %s', (chave, tipo) => {
    expect(tipoChavePix(chave)).toBe(tipo);
  });
});
