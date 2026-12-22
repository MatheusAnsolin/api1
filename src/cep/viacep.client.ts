import { Injectable, Logger } from '@nestjs/common';

export interface EnderecoCep {
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/**
 * Consulta ao ViaCEP (serviço público e gratuito, sem chave). ADR 0010.
 * Nunca lança: falha, timeout ou CEP inexistente viram `null` (o cliente escolhe o bairro manualmente).
 */
@Injectable()
export class ViaCepClient {
  private readonly logger = new Logger(ViaCepClient.name);
  private readonly cache = new Map<
    string,
    { valor: EnderecoCep | null; expira: number }
  >();
  private static readonly TTL_MS = 24 * 60 * 60 * 1000;
  static readonly TIMEOUT_MS = 3000;

  async buscar(cep: string): Promise<EnderecoCep | null> {
    const emCache = this.cache.get(cep);
    if (emCache && emCache.expira > Date.now()) return emCache.valor;

    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
        signal: AbortSignal.timeout(ViaCepClient.TIMEOUT_MS),
      });
      if (!res.ok) return null; // não guarda em cache: pode ser instabilidade
      const dados = (await res.json()) as Record<string, string | boolean>;
      const valor: EnderecoCep | null =
        dados.erro === true || dados.erro === 'true'
          ? null
          : {
              cep,
              rua: String(dados.logradouro ?? ''),
              bairro: String(dados.bairro ?? ''),
              cidade: String(dados.localidade ?? ''),
              uf: String(dados.uf ?? ''),
            };
      this.cache.set(cep, { valor, expira: Date.now() + ViaCepClient.TTL_MS });
      return valor;
    } catch (erro) {
      this.logger.warn(`ViaCEP indisponível: ${(erro as Error).name}`);
      return null;
    }
  }
}
