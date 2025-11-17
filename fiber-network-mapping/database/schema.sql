-- ============================================================================
-- SCHEMA COMPLETO PARA SISTEMA DE MAPEAMENTO DE REDE DE FIBRA ÓPTICA
-- PostgreSQL + PostGIS
-- ============================================================================

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. CENTRAL ÓPTICA (ORIGEM DA FIBRA)
-- ============================================================================
CREATE TABLE central_optica (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    cidade VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    descricao TEXT,
    observacoes TEXT,
    capacidade_placas INTEGER DEFAULT 0,
    geom GEOMETRY(Point, 4326),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_central_optica_geom ON central_optica USING GIST(geom);
CREATE INDEX idx_central_optica_cidade ON central_optica(cidade);

-- ============================================================================
-- 2. PLACAS
-- ============================================================================
CREATE TABLE placa (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    central_id UUID NOT NULL REFERENCES central_optica(id) ON DELETE CASCADE,
    numero INTEGER NOT NULL,
    nome VARCHAR(100),
    capacidade_pons INTEGER DEFAULT 8,
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(central_id, numero)
);

CREATE INDEX idx_placa_central ON placa(central_id);

-- ============================================================================
-- 3. PONs
-- ============================================================================
CREATE TABLE pon (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    placa_id UUID NOT NULL REFERENCES placa(id) ON DELETE CASCADE,
    numero INTEGER NOT NULL,
    nome VARCHAR(100),
    status VARCHAR(50) DEFAULT 'ativo', -- ativo, inativo, manutenção
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(placa_id, numero)
);

CREATE INDEX idx_pon_placa ON pon(placa_id);

-- ============================================================================
-- 4. CAIXA DE EMENDA (CAIXA DE FUSÃO)
-- ============================================================================
CREATE TABLE caixa_emenda (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    central_id UUID REFERENCES central_optica(id),
    placa_id UUID REFERENCES placa(id),
    reserva_tecnica_metros DECIMAL(8, 2) DEFAULT 0,
    cores_sobrando TEXT[], -- array de cores
    observacoes TEXT,
    geom GEOMETRY(Point, 4326),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_caixa_emenda_geom ON caixa_emenda USING GIST(geom);
CREATE INDEX idx_caixa_emenda_central ON caixa_emenda(central_id);

-- ============================================================================
-- 5. FUSÕES NA CAIXA DE EMENDA
-- ============================================================================
CREATE TABLE fusao_caixa_emenda (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    caixa_emenda_id UUID NOT NULL REFERENCES caixa_emenda(id) ON DELETE CASCADE,
    tubo_entrada VARCHAR(50),
    cor_entrada VARCHAR(50) NOT NULL,
    tubo_saida VARCHAR(50),
    cor_saida VARCHAR(50) NOT NULL,
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_fusao_ceo_caixa ON fusao_caixa_emenda(caixa_emenda_id);

-- ============================================================================
-- 6. CAIXA TERMINAÇÃO DE DERIVAÇÃO (CAIXA DE PASSAGEM)
-- ============================================================================
CREATE TABLE caixa_terminacao_derivacao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    central_id UUID REFERENCES central_optica(id),
    caixa_emenda_id UUID REFERENCES caixa_emenda(id),
    placa_id UUID REFERENCES placa(id),
    pon_id UUID REFERENCES pon(id),
    reserva_tecnica_metros DECIMAL(8, 2) DEFAULT 0,
    cores_sobrando TEXT[],
    observacoes TEXT,
    geom GEOMETRY(Point, 4326),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cto_deriv_geom ON caixa_terminacao_derivacao USING GIST(geom);
CREATE INDEX idx_cto_deriv_central ON caixa_terminacao_derivacao(central_id);
CREATE INDEX idx_cto_deriv_pon ON caixa_terminacao_derivacao(pon_id);

-- ============================================================================
-- 7. FUSÕES NA CAIXA DE DERIVAÇÃO
-- ============================================================================
CREATE TABLE fusao_caixa_derivacao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    caixa_derivacao_id UUID NOT NULL REFERENCES caixa_terminacao_derivacao(id) ON DELETE CASCADE,
    cor_entrada VARCHAR(50) NOT NULL,
    cor_saida VARCHAR(50) NOT NULL,
    destino_tipo VARCHAR(50), -- 'cto_comum', 'pto', 'outra_derivacao'
    destino_id UUID,
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_fusao_deriv_caixa ON fusao_caixa_derivacao(caixa_derivacao_id);

-- ============================================================================
-- 8. SPLITTERS
-- ============================================================================
CREATE TABLE splitter (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entidade_tipo VARCHAR(50) NOT NULL, -- 'caixa_derivacao', 'cto_comum', 'pto'
    entidade_id UUID NOT NULL,
    tipo VARCHAR(10) NOT NULL, -- '1x2', '1x4', '1x8', '1x16', '1x24'
    pai_splitter_id UUID REFERENCES splitter(id), -- para encadeamento
    portas_totais INTEGER NOT NULL,
    portas_ocupadas INTEGER DEFAULT 0,
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_splitter_entidade ON splitter(entidade_tipo, entidade_id);

-- ============================================================================
-- 9. CAIXA TERMINAÇÃO ÓPTICA (CAIXA DE ATENDIMENTO)
-- ============================================================================
CREATE TABLE caixa_terminacao_optica (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    derivacao_id UUID REFERENCES caixa_terminacao_derivacao(id),
    central_id UUID REFERENCES central_optica(id),
    placa_id UUID REFERENCES placa(id),
    pon_id UUID REFERENCES pon(id),
    cor_final_fibra VARCHAR(50),
    portas_totais INTEGER DEFAULT 8,
    portas_disponiveis INTEGER DEFAULT 8,
    reserva_tecnica_metros DECIMAL(8, 2) DEFAULT 0,
    observacoes TEXT,
    geom GEOMETRY(Point, 4326),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cto_comum_geom ON caixa_terminacao_optica USING GIST(geom);
CREATE INDEX idx_cto_comum_derivacao ON caixa_terminacao_optica(derivacao_id);
CREATE INDEX idx_cto_comum_pon ON caixa_terminacao_optica(pon_id);

-- ============================================================================
-- 10. PTO (PONTO TERMINAL ÓPTICO)
-- ============================================================================
CREATE TABLE pto (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    cto_comum_id UUID REFERENCES caixa_terminacao_optica(id),
    estrutura_interna BOOLEAN DEFAULT FALSE,
    reserva_tecnica_metros DECIMAL(8, 2) DEFAULT 0,
    observacoes TEXT,
    geom GEOMETRY(Point, 4326),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_pto_geom ON pto USING GIST(geom);
CREATE INDEX idx_pto_cto ON pto(cto_comum_id);

-- ============================================================================
-- 11. ROTAS / CABOS
-- ============================================================================
CREATE TABLE rota (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    origem_tipo VARCHAR(50) NOT NULL, -- 'central', 'caixa_emenda', 'caixa_derivacao', 'cto_comum'
    origem_id UUID NOT NULL,
    destino_tipo VARCHAR(50) NOT NULL,
    destino_id UUID NOT NULL,
    central_id UUID REFERENCES central_optica(id),
    placa_id UUID REFERENCES placa(id),
    pon_id UUID REFERENCES pon(id),
    cor_padrao_visual VARCHAR(7) DEFAULT '#000000', -- preto por padrão
    fusao_string VARCHAR(100), -- ex: 'vermelho->verde'
    reserva_metros DECIMAL(8, 2) DEFAULT 0,
    distancia_metros DECIMAL(10, 2), -- calculada automaticamente
    geom GEOMETRY(LineString, 4326) NOT NULL,
    metadata JSONB, -- dados adicionais flexíveis
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_rota_geom ON rota USING GIST(geom);
CREATE INDEX idx_rota_origem ON rota(origem_tipo, origem_id);
CREATE INDEX idx_rota_destino ON rota(destino_tipo, destino_id);
CREATE INDEX idx_rota_pon ON rota(pon_id);

-- Trigger para calcular distância automaticamente
CREATE OR REPLACE FUNCTION calcular_distancia_rota()
RETURNS TRIGGER AS $$
BEGIN
    NEW.distancia_metros := ST_Length(NEW.geom::geography);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_calcular_distancia
BEFORE INSERT OR UPDATE OF geom ON rota
FOR EACH ROW
EXECUTE FUNCTION calcular_distancia_rota();

-- ============================================================================
-- 12. REGISTRO OTDR (LOG DE MEDIÇÕES)
-- ============================================================================
CREATE TABLE otdr_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    central_id UUID NOT NULL REFERENCES central_optica(id),
    placa_id UUID REFERENCES placa(id),
    pon_id UUID REFERENCES pon(id),
    distancia_medida_metros DECIMAL(10, 2) NOT NULL,
    usuario VARCHAR(100),
    resultado_ponto GEOMETRY(Point, 4326), -- ponto estimado do rompimento
    margem_erro_metros DECIMAL(8, 2) DEFAULT 3,
    pons_afetadas TEXT[], -- lista de PONs sem sinal
    descricao TEXT,
    metadata JSONB, -- dados detalhados do diagnóstico
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_otdr_central ON otdr_log(central_id);
CREATE INDEX idx_otdr_pon ON otdr_log(pon_id);
CREATE INDEX idx_otdr_created ON otdr_log(created_at DESC);

-- ============================================================================
-- 13. CLIENTES / ASSINANTES
-- ============================================================================
CREATE TABLE cliente (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome VARCHAR(255) NOT NULL,
    documento VARCHAR(50),
    telefone VARCHAR(50),
    email VARCHAR(255),
    pto_id UUID REFERENCES pto(id),
    cto_comum_id UUID REFERENCES caixa_terminacao_optica(id),
    porta_cto INTEGER,
    status VARCHAR(50) DEFAULT 'ativo', -- ativo, inativo, suspenso
    plano VARCHAR(100),
    observacoes TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cliente_pto ON cliente(pto_id);
CREATE INDEX idx_cliente_cto ON cliente(cto_comum_id);
CREATE INDEX idx_cliente_status ON cliente(status);

-- ============================================================================
-- 14. VIEWS ÚTEIS
-- ============================================================================

-- View completa de CTOs com informações hierárquicas
CREATE OR REPLACE VIEW v_cto_completo AS
SELECT
    cto.id,
    cto.nome,
    cto.latitude,
    cto.longitude,
    central.nome AS central_nome,
    placa.numero AS placa_numero,
    pon.numero AS pon_numero,
    deriv.nome AS derivacao_nome,
    cto.cor_final_fibra,
    cto.portas_totais,
    cto.portas_disponiveis,
    cto.reserva_tecnica_metros,
    (SELECT COUNT(*) FROM cliente WHERE cto_comum_id = cto.id AND status = 'ativo') AS clientes_ativos
FROM caixa_terminacao_optica cto
LEFT JOIN caixa_terminacao_derivacao deriv ON cto.derivacao_id = deriv.id
LEFT JOIN central_optica central ON cto.central_id = central.id
LEFT JOIN placa ON cto.placa_id = placa.id
LEFT JOIN pon ON cto.pon_id = pon.id;

-- View de rotas com cores
CREATE OR REPLACE VIEW v_rotas_coloridas AS
SELECT
    r.id,
    r.origem_tipo,
    r.origem_id,
    r.destino_tipo,
    r.destino_id,
    c.nome AS central_nome,
    p.numero AS placa_numero,
    po.numero AS pon_numero,
    r.fusao_string,
    r.cor_padrao_visual,
    r.distancia_metros,
    ST_AsGeoJSON(r.geom) AS geojson
FROM rota r
LEFT JOIN central_optica c ON r.central_id = c.id
LEFT JOIN placa p ON r.placa_id = p.id
LEFT JOIN pon po ON r.pon_id = po.id;

-- ============================================================================
-- 15. FUNÇÕES AUXILIARES
-- ============================================================================

-- Função para obter hierarquia de splitters
CREATE OR REPLACE FUNCTION obter_hierarquia_splitter(splitter_id UUID)
RETURNS TABLE(
    id UUID,
    tipo VARCHAR,
    nivel INTEGER,
    portas_totais INTEGER,
    portas_ocupadas INTEGER
) AS $$
WITH RECURSIVE hierarquia AS (
    SELECT
        s.id,
        s.tipo,
        0 AS nivel,
        s.portas_totais,
        s.portas_ocupadas,
        s.pai_splitter_id
    FROM splitter s
    WHERE s.id = splitter_id

    UNION ALL

    SELECT
        s.id,
        s.tipo,
        h.nivel + 1,
        s.portas_totais,
        s.portas_ocupadas,
        s.pai_splitter_id
    FROM splitter s
    INNER JOIN hierarquia h ON s.pai_splitter_id = h.id
)
SELECT id, tipo, nivel, portas_totais, portas_ocupadas
FROM hierarquia
ORDER BY nivel;
$$ LANGUAGE sql;

-- Função para calcular capacidade restante de uma PON
CREATE OR REPLACE FUNCTION calcular_capacidade_pon(pon_uuid UUID)
RETURNS TABLE(
    total_ctos INTEGER,
    portas_totais INTEGER,
    portas_ocupadas INTEGER,
    portas_disponiveis INTEGER,
    percentual_uso DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*)::INTEGER AS total_ctos,
        SUM(cto.portas_totais)::INTEGER AS portas_totais,
        SUM(cto.portas_totais - cto.portas_disponiveis)::INTEGER AS portas_ocupadas,
        SUM(cto.portas_disponiveis)::INTEGER AS portas_disponiveis,
        CASE
            WHEN SUM(cto.portas_totais) > 0
            THEN ROUND((SUM(cto.portas_totais - cto.portas_disponiveis)::DECIMAL / SUM(cto.portas_totais)::DECIMAL) * 100, 2)
            ELSE 0
        END AS percentual_uso
    FROM caixa_terminacao_optica cto
    WHERE cto.pon_id = pon_uuid;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 16. DADOS DE EXEMPLO (OPCIONAL)
-- ============================================================================

-- Inserir cores padrão
CREATE TABLE cores_fibra (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(50) UNIQUE NOT NULL,
    codigo_hex VARCHAR(7) NOT NULL,
    ordem INTEGER
);

INSERT INTO cores_fibra (nome, codigo_hex, ordem) VALUES
('azul', '#0000FF', 1),
('laranja', '#FF8C00', 2),
('verde', '#008000', 3),
('marrom', '#8B4513', 4),
('cinza', '#808080', 5),
('branco', '#FFFFFF', 6),
('vermelho', '#FF0000', 7),
('preto', '#000000', 8),
('amarelo', '#FFFF00', 9),
('violeta', '#8B00FF', 10),
('rosa', '#FF69B4', 11),
('aqua', '#00FFFF', 12);

-- ============================================================================
-- 17. PERMISSÕES E SEGURANÇA (ajustar conforme necessário)
-- ============================================================================

-- Criar roles básicas
-- CREATE ROLE fiber_admin;
-- CREATE ROLE fiber_tecnico;
-- CREATE ROLE fiber_viewer;

-- GRANT ALL ON ALL TABLES IN SCHEMA public TO fiber_admin;
-- GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO fiber_tecnico;
-- GRANT SELECT ON ALL TABLES IN SCHEMA public TO fiber_viewer;

-- ============================================================================
-- FIM DO SCHEMA
-- ============================================================================
