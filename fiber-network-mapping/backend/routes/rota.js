const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET - Listar todas as rotas
router.get('/', async (req, res) => {
  try {
    const { pon_id, central_id, placa_id } = req.query;
    let where = [];
    let params = [];
    let idx = 1;

    if (pon_id) {
      where.push(`pon_id = $${idx++}`);
      params.push(pon_id);
    }
    if (central_id) {
      where.push(`central_id = $${idx++}`);
      params.push(central_id);
    }
    if (placa_id) {
      where.push(`placa_id = $${idx++}`);
      params.push(placa_id);
    }

    const whereClause = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const result = await query(`
      SELECT
        id, origem_tipo, origem_id, destino_tipo, destino_id,
        central_id, placa_id, pon_id, cor_padrao_visual,
        fusao_string, reserva_metros, distancia_metros,
        ST_AsGeoJSON(geom) as geojson, metadata, created_at
      FROM rota
      ${whereClause}
      ORDER BY created_at
    `, params);

    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Criar nova rota
router.post('/', async (req, res) => {
  try {
    const {
      origem_tipo,
      origem_id,
      destino_tipo,
      destino_id,
      central_id,
      placa_id,
      pon_id,
      cor_padrao_visual,
      fusao_string,
      reserva_metros,
      geojson,
      metadata
    } = req.body;

    const result = await query(`
      INSERT INTO rota (
        origem_tipo, origem_id, destino_tipo, destino_id,
        central_id, placa_id, pon_id, cor_padrao_visual,
        fusao_string, reserva_metros, geom, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, ST_SetSRID(ST_GeomFromGeoJSON($11), 4326), $12)
      RETURNING id, ST_AsGeoJSON(geom) as geojson, distancia_metros
    `, [
      origem_tipo, origem_id, destino_tipo, destino_id,
      central_id, placa_id, pon_id, cor_padrao_visual || '#000000',
      fusao_string, reserva_metros || 0, JSON.stringify(geojson), JSON.stringify(metadata || {})
    ]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Obter rotas coloridas (com cores de fusão)
router.get('/coloridas', async (req, res) => {
  try {
    const { pon_id } = req.query;
    const result = await query(`SELECT * FROM v_rotas_coloridas WHERE pon_numero = $1`, [pon_id]);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE
router.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM rota WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rota não encontrada' });
    }
    res.json({ success: true, message: 'Rota removida com sucesso' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
