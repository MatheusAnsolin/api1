-- CreateEnum
CREATE TYPE "TipoAdicional" AS ENUM ('CALDA', 'EXTRA', 'ACOMPANHAMENTO');

-- CreateEnum
CREATE TYPE "Modalidade" AS ENUM ('ENTREGA', 'RETIRADA');

-- CreateEnum
CREATE TYPE "FormaPagamento" AS ENUM ('PIX_AGORA', 'PIX_NO_RECEBIMENTO', 'CARTAO_NO_RECEBIMENTO', 'DINHEIRO_NO_RECEBIMENTO');

-- CreateEnum
CREATE TYPE "StatusPedido" AS ENUM ('AGUARDANDO_PAGAMENTO', 'RECEBIDO', 'ACEITO', 'EM_PREPARO', 'SAIU_PARA_ENTREGA', 'PRONTO_PARA_RETIRADA', 'CONCLUIDO', 'EXPIRADO', 'RECUSADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "categorias" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "produtos" (
    "id" SERIAL NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "preco_centavos" INTEGER NOT NULL,
    "limite_acompanhamentos" INTEGER NOT NULL,
    "imagem_url" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "produtos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "adicionais" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoAdicional" NOT NULL,
    "nome" TEXT NOT NULL,
    "preco_centavos" INTEGER NOT NULL DEFAULT 0,
    "imagem_url" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "adicionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracao_loja" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nome_loja" TEXT NOT NULL DEFAULT 'Rei do Açaí',
    "fechada_manualmente" BOOLEAN NOT NULL DEFAULT false,
    "pedido_minimo_entrega_centavos" INTEGER NOT NULL DEFAULT 0,
    "prazo_pix_minutos" INTEGER NOT NULL DEFAULT 20,
    "desconto_pix_basis_points" INTEGER NOT NULL DEFAULT 0,
    "extras_contam_no_limite" BOOLEAN NOT NULL DEFAULT false,
    "max_repeticao_por_adicional" INTEGER NOT NULL DEFAULT 2,
    "max_extras_por_item" INTEGER NOT NULL DEFAULT 6,
    "pix_chave" TEXT,
    "pix_nome_recebedor" TEXT,
    "pix_cidade_recebedor" TEXT,
    "cidade_entrega" TEXT,
    "uf_entrega" TEXT,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "configuracao_loja_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "horarios_funcionamento" (
    "id" SERIAL NOT NULL,
    "dia_semana" INTEGER NOT NULL,
    "inicio_min" INTEGER NOT NULL,
    "fim_min" INTEGER NOT NULL,

    CONSTRAINT "horarios_funcionamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bairros" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "taxa_centavos" INTEGER NOT NULL,
    "sinonimos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ativo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "bairros_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formas_pagamento_modalidade" (
    "modalidade" "Modalidade" NOT NULL,
    "forma" "FormaPagamento" NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "formas_pagamento_modalidade_pkey" PRIMARY KEY ("modalidade","forma")
);

-- CreateTable
CREATE TABLE "pedidos" (
    "id" UUID NOT NULL,
    "codigo" TEXT NOT NULL,
    "dia" DATE NOT NULL,
    "token_acompanhamento" TEXT NOT NULL,
    "status" "StatusPedido" NOT NULL,
    "modalidade" "Modalidade" NOT NULL,
    "forma_pagamento" "FormaPagamento" NOT NULL,
    "troco_para_centavos" INTEGER,
    "cliente_nome" TEXT NOT NULL,
    "cliente_telefone" TEXT NOT NULL,
    "bairro_id" INTEGER,
    "endereco_cep" TEXT,
    "endereco_rua" TEXT,
    "endereco_numero" TEXT,
    "endereco_complemento" TEXT,
    "endereco_bairro" TEXT,
    "endereco_referencia" TEXT,
    "subtotal_centavos" INTEGER NOT NULL,
    "desconto_centavos" INTEGER NOT NULL DEFAULT 0,
    "taxa_entrega_centavos" INTEGER NOT NULL DEFAULT 0,
    "total_centavos" INTEGER NOT NULL,
    "pix_payload" TEXT,
    "pagamento_expira_em" TIMESTAMPTZ,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "pedidos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_pedido" (
    "id" SERIAL NOT NULL,
    "pedido_id" UUID NOT NULL,
    "produto_id" INTEGER,
    "produto_nome" TEXT NOT NULL,
    "preco_base_centavos" INTEGER NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "preco_unitario_centavos" INTEGER NOT NULL,
    "subtotal_centavos" INTEGER NOT NULL,
    "observacao" TEXT,

    CONSTRAINT "itens_pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_adicionais" (
    "id" SERIAL NOT NULL,
    "item_id" INTEGER NOT NULL,
    "adicional_id" INTEGER,
    "tipo" "TipoAdicional" NOT NULL,
    "nome" TEXT NOT NULL,
    "preco_centavos" INTEGER NOT NULL,
    "quantidade" INTEGER NOT NULL,

    CONSTRAINT "itens_adicionais_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_status" (
    "id" SERIAL NOT NULL,
    "pedido_id" UUID NOT NULL,
    "de" "StatusPedido",
    "para" "StatusPedido" NOT NULL,
    "motivo" TEXT,
    "autor" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "historico_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categorias_nome_key" ON "categorias"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "produtos_nome_key" ON "produtos"("nome");

-- CreateIndex
CREATE INDEX "produtos_categoria_id_idx" ON "produtos"("categoria_id");

-- CreateIndex
CREATE UNIQUE INDEX "adicionais_tipo_nome_key" ON "adicionais"("tipo", "nome");

-- CreateIndex
CREATE INDEX "horarios_funcionamento_dia_semana_idx" ON "horarios_funcionamento"("dia_semana");

-- CreateIndex
CREATE UNIQUE INDEX "bairros_nome_key" ON "bairros"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "pedidos_token_acompanhamento_key" ON "pedidos"("token_acompanhamento");

-- CreateIndex
CREATE INDEX "pedidos_status_criado_em_idx" ON "pedidos"("status", "criado_em");

-- CreateIndex
CREATE INDEX "pedidos_cliente_telefone_idx" ON "pedidos"("cliente_telefone");

-- CreateIndex
CREATE UNIQUE INDEX "pedidos_dia_codigo_key" ON "pedidos"("dia", "codigo");

-- CreateIndex
CREATE INDEX "itens_pedido_pedido_id_idx" ON "itens_pedido"("pedido_id");

-- CreateIndex
CREATE INDEX "itens_adicionais_item_id_idx" ON "itens_adicionais"("item_id");

-- CreateIndex
CREATE INDEX "historico_status_pedido_id_criado_em_idx" ON "historico_status"("pedido_id", "criado_em");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- AddForeignKey
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_bairro_id_fkey" FOREIGN KEY ("bairro_id") REFERENCES "bairros"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_pedido" ADD CONSTRAINT "itens_pedido_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_pedido" ADD CONSTRAINT "itens_pedido_produto_id_fkey" FOREIGN KEY ("produto_id") REFERENCES "produtos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_adicionais" ADD CONSTRAINT "itens_adicionais_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "itens_pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_status" ADD CONSTRAINT "historico_status_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
