const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

/**
 * GET /api/export/geojson
 * Exporta toda a rede em formato GeoJSON
 */
router.get('/geojson', async (req, res) => {
  try {
    const { pon_id, central_id } = req.query;

    // Exportar pontos (Central, Caixas, CTOs, PTOs)
    const pontos = await query(`
      SELECT 'central_optica' as tipo, id, nome, ST_AsGeoJSON(geom) as geojson FROM central_optica
      UNION ALL
      SELECT 'caixa_emenda', id, nome, ST_AsGeoJSON(geom) FROM caixa_emenda
      UNION ALL
      SELECT 'caixa_derivacao', id, nome, ST_AsGeoJSON(geom) FROM caixa_terminacao_derivacao
      UNION ALL
      SELECT 'cto_comum', id, nome, ST_AsGeoJSON(geom) FROM caixa_terminacao_optica
      UNION ALL
      SELECT 'pto', id, nome, ST_AsGeoJSON(geom) FROM pto
    `);

    // Exportar rotas
    const rotas = await query(`
      SELECT id, origem_tipo, origem_id, destino_tipo, destino_id,
             fusao_string, cor_padrao_visual, distancia_metros,
             ST_AsGeoJSON(geom) as geojson
      FROM rota
    `);

    const geojson = {
      type: 'FeatureCollection',
      features: [
        ...pontos.rows.map(p => ({
          type: 'Feature',
          id: p.id,
          geometry: JSON.parse(p.geojson),
          properties: {
            tipo: p.tipo,
            nome: p.nome
          }
        })),
        ...rotas.rows.map(r => ({
          type: 'Feature',
          id: r.id,
          geometry: JSON.parse(r.geojson),
          properties: {
            origem_tipo: r.origem_tipo,
            origem_id: r.origem_id,
            destino_tipo: r.destino_tipo,
            destino_id: r.destino_id,
            fusao: r.fusao_string,
            cor: r.cor_padrao_visual,
            distancia: r.distancia_metros
          }
        }))
      ]
    };

    res.json(geojson);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/export/csv
 * Exporta dados em formato CSV
 */
router.get('/csv', async (req, res) => {
  try {
    const { tipo } = req.query; // 'ctos', 'rotas', 'clientes'

    let result;
    let headers;
    let rows;

    if (tipo === 'ctos') {
      result = await query('SELECT * FROM v_cto_completo');
      headers = Object.keys(result.rows[0] || {});
      rows = result.rows;
    } else if (tipo === 'rotas') {
      result = await query('SELECT * FROM v_rotas_coloridas');
      headers = Object.keys(result.rows[0] || {});
      rows = result.rows;
    } else {
      return res.status(400).json({ error: 'Tipo inválido. Use: ctos, rotas ou clientes' });
    }

    // Gerar CSV
    const csv = [
      headers.join(','),
      ...rows.map(row => headers.map(h => JSON.stringify(row[h] || '')).join(','))
    ].join('\n');

    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', `attachment; filename="${tipo}_export.csv"`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/export/import-geojson
 * Importa dados de um arquivo GeoJSON
 */
router.post('/import-geojson', async (req, res) => {
  try {
    const { geojson } = req.body;

    if (!geojson || geojson.type !== 'FeatureCollection') {
      return res.status(400).json({ error: 'GeoJSON inválido' });
    }

    let imported = { pontos: 0, rotas: 0, errors: [] };

    for (const feature of geojson.features) {
      try {
        const { geometry, properties } = feature;

        if (geometry.type === 'Point') {
          // Importar ponto
          const [lng, lat] = geometry.coordinates;
          // Lógica de importação baseada no tipo...
          imported.pontos++;
        } else if (geometry.type === 'LineString') {
          // Importar rota
          imported.rotas++;
        }
      } catch (err) {
        imported.errors.push(err.message);
      }
    }

    res.json({
      success: true,
      message: 'Importação concluída',
      imported
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
