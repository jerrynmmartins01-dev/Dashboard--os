const express = require('express');
const router = express.Router();
const { query } = require('../config/database');

// GET - Listar todas as Centrais Ópticas
router.get('/', async (req, res) => {
  try {
    const result = await query(`
      SELECT
        id, nome, cidade, latitude, longitude, descricao,
        observacoes, capacidade_placas,
        ST_AsGeoJSON(geom) as geojson,
        created_at, updated_at
      FROM central_optica
      ORDER BY nome
    `);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET - Buscar por ID
router.get('/:id', async (req, res) => {
  try {
    const result = await query(`
      SELECT
        id, nome, cidade, latitude, longitude, descricao,
        observacoes, capacidade_placas,
        ST_AsGeoJSON(geom) as geojson,
        created_at, updated_at
      FROM central_optica
      WHERE id = $1
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Central não encontrada' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST - Criar nova Central Óptica
router.post('/', async (req, res) => {
  try {
    const { nome, cidade, latitude, longitude, descricao, observacoes, capacidade_placas } = req.body;

    const result = await query(`
      INSERT INTO central_optica (nome, cidade, latitude, longitude, descricao, observacoes, capacidade_placas, geom)
      VALUES ($1, $2, $3, $4, $5, $6, $7, ST_SetSRID(ST_MakePoint($8, $9), 4326))
      RETURNING id, nome, cidade, latitude, longitude, ST_AsGeoJSON(geom) as geojson
    `, [nome, cidade, latitude, longitude, descricao, observacoes, capacidade_placas, longitude, latitude]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT - Atualizar Central Óptica
router.put('/:id', async (req, res) => {
  try {
    const { nome, cidade, latitude, longitude, descricao, observacoes, capacidade_placas } = req.body;

    const result = await query(`
      UPDATE central_optica
      SET nome = $1, cidade = $2, latitude = $3, longitude = $4,
          descricao = $5, observacoes = $6, capacidade_placas = $7,
          geom = ST_SetSRID(ST_MakePoint($8, $9), 4326),
          updated_at = NOW()
      WHERE id = $10
      RETURNING id, nome, cidade, latitude, longitude, ST_AsGeoJSON(geom) as geojson
    `, [nome, cidade, latitude, longitude, descricao, observacoes, capacidade_placas, longitude, latitude, req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Central não encontrada' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE - Remover Central Óptica
router.delete('/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM central_optica WHERE id = $1 RETURNING id', [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Central não encontrada' });
    }

    res.json({ success: true, message: 'Central removida com sucesso' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
