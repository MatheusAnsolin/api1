/**
 * Dados de exemplo (desenvolvimento e demo). Baseados no cardápio do protótipo legado, corrigido:
 * sem produto duplicado e com preços distintos por tamanho. Valores reais virão da loja
 * (rei/docs/perguntas-abertas.md, P-01 a P-07) e são editáveis no painel.
 */
export const CATEGORIAS = [
  { nome: 'Copos', ordem: 1 },
  { nome: 'Barcas', ordem: 2 },
  { nome: 'Sorvetes', ordem: 3 },
] as const;

export const PRODUTOS = [
  {
    categoria: 'Copos',
    nome: 'Copo 200 ml',
    descricao: 'Até 2 acompanhamentos',
    precoCentavos: 800,
    limiteAcompanhamentos: 2,
    imagemUrl: '/img/acai.png',
    ordem: 1,
  },
  {
    categoria: 'Copos',
    nome: 'Copo 300 ml',
    descricao: 'Até 3 acompanhamentos',
    precoCentavos: 1300,
    limiteAcompanhamentos: 3,
    imagemUrl: '/img/acai.png',
    ordem: 2,
  },
  {
    categoria: 'Copos',
    nome: 'Copo 500 ml',
    descricao: 'Até 3 acompanhamentos',
    precoCentavos: 1800,
    limiteAcompanhamentos: 3,
    imagemUrl: '/img/acai.png',
    ordem: 3,
  },
  {
    categoria: 'Barcas',
    nome: 'Barca 500 g',
    descricao: 'Até 4 acompanhamentos',
    precoCentavos: 2200,
    limiteAcompanhamentos: 4,
    imagemUrl: '/img/barca.png',
    ordem: 1,
  },
  {
    categoria: 'Barcas',
    nome: 'Barca 700 g',
    descricao: 'Até 4 acompanhamentos',
    precoCentavos: 2800,
    limiteAcompanhamentos: 4,
    imagemUrl: '/img/barca.png',
    ordem: 2,
  },
  {
    categoria: 'Sorvetes',
    nome: 'Sorvete 1 L',
    descricao: 'Até 4 acompanhamentos',
    precoCentavos: 2500,
    limiteAcompanhamentos: 4,
    imagemUrl: '/img/placeholder.png',
    ordem: 1,
  },
] as const;

export const CALDAS = [
  'Açaí',
  'Caramelo',
  'Chocolate',
  'Leite condensado',
  'Limão',
  'Menta',
  'Morango',
  'Uva',
];

export const EXTRAS = [
  { nome: 'Morango', precoCentavos: 500 },
  { nome: 'KitKat', precoCentavos: 400 },
  { nome: 'Bis', precoCentavos: 200 },
  { nome: 'Bombom', precoCentavos: 200 },
  { nome: 'Confete', precoCentavos: 200 },
  { nome: 'Gotas de chocolate', precoCentavos: 200 },
  { nome: 'Kiwi', precoCentavos: 200 },
];

export const ACOMPANHAMENTOS = [
  'Farinha láctea',
  'Flocos de arroz',
  'Granola',
  'Granulado',
  'Leite em pó',
  'Ovomaltine',
  'Paçoca',
];

/** Bairros fictícios (P-03). */
export const BAIRROS = [
  { nome: 'Centro', taxaCentavos: 500, sinonimos: [] as string[] },
  {
    nome: 'Jardim Primavera',
    taxaCentavos: 700,
    sinonimos: ['Jd Primavera', 'Jd. Primavera'],
  },
  { nome: 'Vila Nova', taxaCentavos: 1000, sinonimos: ['Vl Nova', 'Vl. Nova'] },
];

/** Seg–Dom, 14:00–22:00 (P-02). */
export const HORARIOS = [0, 1, 2, 3, 4, 5, 6].map((diaSemana) => ({
  diaSemana,
  inicioMin: 14 * 60,
  fimMin: 22 * 60,
}));

/** ADR 0008: entrega = só Pix agora; retirada = Pix agora ou pagamento na loja. */
export const FORMAS_PAGAMENTO = [
  { modalidade: 'ENTREGA', forma: 'PIX_AGORA', ativa: true },
  { modalidade: 'ENTREGA', forma: 'PIX_NO_RECEBIMENTO', ativa: false },
  { modalidade: 'ENTREGA', forma: 'CARTAO_NO_RECEBIMENTO', ativa: false },
  { modalidade: 'ENTREGA', forma: 'DINHEIRO_NO_RECEBIMENTO', ativa: false },
  { modalidade: 'RETIRADA', forma: 'PIX_AGORA', ativa: true },
  { modalidade: 'RETIRADA', forma: 'PIX_NO_RECEBIMENTO', ativa: true },
  { modalidade: 'RETIRADA', forma: 'CARTAO_NO_RECEBIMENTO', ativa: true },
  { modalidade: 'RETIRADA', forma: 'DINHEIRO_NO_RECEBIMENTO', ativa: true },
] as const;

export const CONFIGURACAO = {
  id: 1,
  nomeLoja: 'Rei do Açaí',
  pedidoMinimoEntregaCentavos: 1500,
  prazoPixMinutos: 20,
  descontoPixBasisPoints: 0,
  extrasContamNoLimite: false,
  maxRepeticaoPorAdicional: 2,
  maxExtrasPorItem: 6,
  // Chave fictícia: a produção exige configurar a chave real antes de abrir (P-05).
  pixChave: 'pix@reidoacai.exemplo',
  pixNomeRecebedor: 'REI DO ACAI',
  pixCidadeRecebedor: 'SAO PAULO',
  cidadeEntrega: null,
  ufEntrega: null,
};
