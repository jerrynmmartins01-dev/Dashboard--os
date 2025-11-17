/**
 * SERVIÇO OTDR - ALGORITMO DE DETECÇÃO DE ROMPIMENTO
 * Calcula o ponto estimado de rompimento baseado na medição OTDR
 */

const { query } = require('../config/database');
const turf = require('@turf/turf');

class OTDRService {
  /**
   * Calcula o ponto de rompimento baseado na medição OTDR
   * @param {Object} params - { central_id, placa_id, pon_id, distancia_medida_metros, margem_erro_metros }
   * @returns {Object} Resultado com ponto estimado, trechos afetados, CTOs afetadas
   */
  async calcularRompimento(params) {
    const {
      central_id,
      placa_id,
      pon_id,
      distancia_medida_metros,
      margem_erro_metros = 3,
      usuario = 'system'
    } = params;

    try {
      // 1. Buscar todas as rotas da PON especificada
      const rotasResult = await query(`
        SELECT
          r.id,
          r.origem_tipo,
          r.origem_id,
          r.destino_tipo,
          r.destino_id,
          r.distancia_metros,
          r.reserva_metros,
          ST_AsGeoJSON(r.geom) as geojson,
          r.fusao_string
        FROM rota r
        WHERE r.pon_id = $1
        ORDER BY r.created_at
      `, [pon_id]);

      if (rotasResult.rows.length === 0) {
        throw new Error('Nenhuma rota encontrada para esta PON');
      }

      // 2. Construir grafo da rede (mapa de conexões)
      const grafo = this._construirGrafo(rotasResult.rows);

      // 3. Buscar informações de reserva técnica das caixas
      const reservasTecnicas = await this._buscarReservasTecnicas([
        ...new Set(rotasResult.rows.flatMap(r => [r.origem_id, r.destino_id]))
      ]);

      // 4. Encontrar todos os caminhos da Central até os PTOs/CTOs
      const caminhos = this._encontrarCaminhos(grafo, central_id, rotasResult.rows);

      // 5. Calcular distância acumulada para cada ponto da rede
      const pontosComDistancia = await this._calcularDistanciasAcumuladas(
        caminhos,
        reservasTecnicas,
        rotasResult.rows
      );

      // 6. Encontrar ponto mais próximo da medição OTDR
      const pontoRompimento = this._encontrarPontoRompimento(
        pontosComDistancia,
        distancia_medida_metros,
        margem_erro_metros
      );

      // 7. Identificar trechos e CTOs afetados
      const afetados = await this._identificarAfetados(
        pontoRompimento,
        pontosComDistancia,
        distancia_medida_metros
      );

      // 8. Registrar no log
      const logId = await this._registrarLog({
        central_id,
        placa_id,
        pon_id,
        distancia_medida_metros,
        resultado_ponto: pontoRompimento.geometria,
        margem_erro_metros,
        pons_afetadas: afetados.pons,
        usuario,
        metadata: {
          total_trechos: rotasResult.rows.length,
          ctos_afetadas: afetados.ctos.length,
          distancia_calculada: pontoRompimento.distancia_acumulada
        }
      });

      return {
        success: true,
        log_id: logId,
        ponto_rompimento: {
          latitude: pontoRompimento.latitude,
          longitude: pontoRompimento.longitude,
          distancia_acumulada: pontoRompimento.distancia_acumulada,
          margem_erro_metros,
          tipo_entidade: pontoRompimento.tipo,
          entidade_id: pontoRompimento.id,
          entidade_nome: pontoRompimento.nome
        },
        afetados: {
          ctos: afetados.ctos,
          ptos: afetados.ptos,
          pons: afetados.pons,
          trechos: afetados.trechos
        },
        recomendacoes: this._gerarRecomendacoes(pontoRompimento, afetados)
      };

    } catch (error) {
      console.error('Erro ao calcular rompimento OTDR:', error);
      throw error;
    }
  }

  /**
   * Constrói um grafo de adjacências da rede
   */
  _construirGrafo(rotas) {
    const grafo = new Map();

    rotas.forEach(rota => {
      const chaveOrigem = `${rota.origem_tipo}:${rota.origem_id}`;
      const chaveDestino = `${rota.destino_tipo}:${rota.destino_id}`;

      if (!grafo.has(chaveOrigem)) {
        grafo.set(chaveOrigem, []);
      }

      grafo.get(chaveOrigem).push({
        destino: chaveDestino,
        rota: rota
      });
    });

    return grafo;
  }

  /**
   * Busca reservas técnicas de todas as entidades
   */
  async _buscarReservasTecnicas(entidadeIds) {
    const reservas = new Map();

    // Buscar de todas as tabelas que possuem reserva técnica
    const queries = [
      { tabela: 'caixa_emenda', tipo: 'caixa_emenda' },
      { tabela: 'caixa_terminacao_derivacao', tipo: 'caixa_derivacao' },
      { tabela: 'caixa_terminacao_optica', tipo: 'cto_comum' },
      { tabela: 'pto', tipo: 'pto' }
    ];

    for (const { tabela, tipo } of queries) {
      const result = await query(`
        SELECT id, nome, reserva_tecnica_metros, latitude, longitude
        FROM ${tabela}
        WHERE id = ANY($1)
      `, [entidadeIds]);

      result.rows.forEach(row => {
        const chave = `${tipo}:${row.id}`;
        reservas.set(chave, {
          id: row.id,
          nome: row.nome,
          tipo,
          reserva_metros: parseFloat(row.reserva_tecnica_metros) || 0,
          latitude: parseFloat(row.latitude),
          longitude: parseFloat(row.longitude)
        });
      });
    }

    return reservas;
  }

  /**
   * Encontra todos os caminhos da central até os pontos finais
   */
  _encontrarCaminhos(grafo, origem_id, rotas) {
    const caminhos = [];
    const chaveInicial = `central_optica:${origem_id}`;

    const dfs = (chaveAtual, caminhoAtual) => {
      const adjacentes = grafo.get(chaveAtual) || [];

      if (adjacentes.length === 0) {
        // Ponto final (folha)
        caminhos.push([...caminhoAtual]);
        return;
      }

      adjacentes.forEach(({ destino, rota }) => {
        caminhoAtual.push(rota);
        dfs(destino, caminhoAtual);
        caminhoAtual.pop();
      });
    };

    dfs(chaveInicial, []);
    return caminhos;
  }

  /**
   * Calcula distâncias acumuladas ao longo de cada caminho
   */
  async _calcularDistanciasAcumuladas(caminhos, reservasTecnicas, rotas) {
    const pontosComDistancia = [];

    for (const caminho of caminhos) {
      let distanciaAcumulada = 0;

      for (let i = 0; i < caminho.length; i++) {
        const rota = caminho[i];
        const geojson = JSON.parse(rota.geojson);

        // Adicionar distância da rota
        distanciaAcumulada += parseFloat(rota.distancia_metros);

        // Adicionar reserva técnica do destino
        const chaveDestino = `${rota.destino_tipo}:${rota.destino_id}`;
        const reserva = reservasTecnicas.get(chaveDestino);

        if (reserva) {
          distanciaAcumulada += reserva.reserva_metros;

          // Adicionar ponto com distância acumulada
          pontosComDistancia.push({
            id: reserva.id,
            nome: reserva.nome,
            tipo: reserva.tipo,
            latitude: reserva.latitude,
            longitude: reserva.longitude,
            distancia_acumulada: distanciaAcumulada,
            geometria: geojson,
            reserva_metros: reserva.reserva_metros
          });
        }
      }
    }

    // Ordenar por distância acumulada
    pontosComDistancia.sort((a, b) => a.distancia_acumulada - b.distancia_acumulada);

    return pontosComDistancia;
  }

  /**
   * Encontra o ponto mais próximo da medição OTDR
   */
  _encontrarPontoRompimento(pontos, distanciaOTDR, margemErro) {
    let pontoMaisProximo = null;
    let menorDiferenca = Infinity;

    for (const ponto of pontos) {
      const diferenca = Math.abs(ponto.distancia_acumulada - distanciaOTDR);

      if (diferenca <= margemErro && diferenca < menorDiferenca) {
        menorDiferenca = diferenca;
        pontoMaisProximo = ponto;
      }
    }

    // Se não encontrou dentro da margem, pegar o mais próximo
    if (!pontoMaisProximo && pontos.length > 0) {
      pontoMaisProximo = pontos.reduce((prev, curr) => {
        return Math.abs(curr.distancia_acumulada - distanciaOTDR) <
               Math.abs(prev.distancia_acumulada - distanciaOTDR)
          ? curr
          : prev;
      });
    }

    return pontoMaisProximo;
  }

  /**
   * Identifica todos os elementos afetados após o ponto de rompimento
   */
  async _identificarAfetados(pontoRompimento, todosPontos, distanciaOTDR) {
    const afetados = {
      ctos: [],
      ptos: [],
      pons: [],
      trechos: []
    };

    if (!pontoRompimento) {
      return afetados;
    }

    // Todos os pontos após o rompimento estão afetados
    const pontosAfetados = todosPontos.filter(
      p => p.distancia_acumulada >= pontoRompimento.distancia_acumulada
    );

    for (const ponto of pontosAfetados) {
      if (ponto.tipo === 'cto_comum') {
        // Buscar CTOs e seus clientes
        const ctoResult = await query(`
          SELECT
            cto.id,
            cto.nome,
            cto.latitude,
            cto.longitude,
            cto.portas_totais,
            cto.portas_disponiveis,
            COUNT(c.id) as clientes_afetados
          FROM caixa_terminacao_optica cto
          LEFT JOIN cliente c ON c.cto_comum_id = cto.id AND c.status = 'ativo'
          WHERE cto.id = $1
          GROUP BY cto.id
        `, [ponto.id]);

        if (ctoResult.rows.length > 0) {
          afetados.ctos.push(ctoResult.rows[0]);
        }
      } else if (ponto.tipo === 'pto') {
        afetados.ptos.push({
          id: ponto.id,
          nome: ponto.nome,
          latitude: ponto.latitude,
          longitude: ponto.longitude
        });
      }
    }

    return afetados;
  }

  /**
   * Registra a medição OTDR no log
   */
  async _registrarLog(dados) {
    const result = await query(`
      INSERT INTO otdr_log (
        central_id,
        placa_id,
        pon_id,
        distancia_medida_metros,
        resultado_ponto,
        margem_erro_metros,
        pons_afetadas,
        usuario,
        metadata
      ) VALUES ($1, $2, $3, $4, ST_SetSRID(ST_GeomFromGeoJSON($5), 4326), $6, $7, $8, $9)
      RETURNING id
    `, [
      dados.central_id,
      dados.placa_id,
      dados.pon_id,
      dados.distancia_medida_metros,
      JSON.stringify(dados.resultado_ponto),
      dados.margem_erro_metros,
      dados.pons_afetadas,
      dados.usuario,
      JSON.stringify(dados.metadata)
    ]);

    return result.rows[0].id;
  }

  /**
   * Gera recomendações para o técnico
   */
  _gerarRecomendacoes(pontoRompimento, afetados) {
    const recomendacoes = [];

    if (pontoRompimento) {
      recomendacoes.push(
        `Inspecionar fisicamente o ponto: ${pontoRompimento.nome} (${pontoRompimento.tipo})`
      );

      recomendacoes.push(
        `Coordenadas GPS: ${pontoRompimento.latitude}, ${pontoRompimento.longitude}`
      );
    }

    if (afetados.ctos.length > 0) {
      recomendacoes.push(
        `${afetados.ctos.length} CTO(s) afetada(s) - verificar conectividade`
      );

      const totalClientes = afetados.ctos.reduce(
        (sum, cto) => sum + parseInt(cto.clientes_afetados || 0),
        0
      );

      if (totalClientes > 0) {
        recomendacoes.push(
          `Aproximadamente ${totalClientes} cliente(s) sem sinal`
        );
      }
    }

    recomendacoes.push(
      'Verificar cabos próximos, emendas e caixas de fusão na região'
    );

    return recomendacoes;
  }

  /**
   * Busca histórico de medições OTDR
   */
  async buscarHistorico(filtros = {}) {
    const { central_id, placa_id, pon_id, limit = 50 } = filtros;

    let whereClause = [];
    let params = [];
    let paramIndex = 1;

    if (central_id) {
      whereClause.push(`central_id = $${paramIndex++}`);
      params.push(central_id);
    }

    if (placa_id) {
      whereClause.push(`placa_id = $${paramIndex++}`);
      params.push(placa_id);
    }

    if (pon_id) {
      whereClause.push(`pon_id = $${paramIndex++}`);
      params.push(pon_id);
    }

    const where = whereClause.length > 0 ? `WHERE ${whereClause.join(' AND ')}` : '';

    const result = await query(`
      SELECT
        o.id,
        o.central_id,
        o.placa_id,
        o.pon_id,
        o.distancia_medida_metros,
        ST_AsGeoJSON(o.resultado_ponto) as ponto_geojson,
        o.margem_erro_metros,
        o.pons_afetadas,
        o.usuario,
        o.metadata,
        o.created_at,
        c.nome as central_nome,
        pl.numero as placa_numero,
        po.numero as pon_numero
      FROM otdr_log o
      LEFT JOIN central_optica c ON o.central_id = c.id
      LEFT JOIN placa pl ON o.placa_id = pl.id
      LEFT JOIN pon po ON o.pon_id = po.id
      ${where}
      ORDER BY o.created_at DESC
      LIMIT $${paramIndex}
    `, [...params, limit]);

    return result.rows;
  }
}

module.exports = new OTDRService();
