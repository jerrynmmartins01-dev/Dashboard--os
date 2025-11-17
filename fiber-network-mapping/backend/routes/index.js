/**
 * CONSOLIDAÇÃO DE TODAS AS ROTAS
 * Arquivo único com todas as rotas principais da API
 */

const express = require('express');
const { query } = require('../config/database');

// Helper para criar rotas CRUD padrão
const createCRUDRoutes = (tableName, selectFields, geometryFields = ['latitude', 'longitude']) => {
  const router = express.Router();

  // GET - Listar todos
  router.get('/', async (req, res) => {
    try {
      const result = await query(`
        SELECT ${selectFields}, ST_AsGeoJSON(geom) as geojson
        FROM ${tableName}
        ORDER BY created_at DESC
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
        SELECT ${selectFields}, ST_AsGeoJSON(geom) as geojson
        FROM ${tableName}
        WHERE id = $1
      `, [req.params.id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Registro não encontrado' });
      }

      res.json({ success: true, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // POST - Criar
  router.post('/', async (req, res) => {
    try {
      const fields = Object.keys(req.body).filter(k => k !== 'geom');
      const values = fields.map(f => req.body[f]);
      const placeholders = fields.map((_, i) => `$${i + 1}`).join(', ');

      const lat = req.body[geometryFields[0]];
      const lng = req.body[geometryFields[1]];

      const result = await query(`
        INSERT INTO ${tableName} (${fields.join(', ')}, geom)
        VALUES (${placeholders}, ST_SetSRID(ST_MakePoint($${values.length + 1}, $${values.length + 2}), 4326))
        RETURNING id, ${selectFields}, ST_AsGeoJSON(geom) as geojson
      `, [...values, lng, lat]);

      res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // PUT - Atualizar
  router.put('/:id', async (req, res) => {
    try {
      const fields = Object.keys(req.body).filter(k => k !== 'geom' && k !== 'id');
      const setClause = fields.map((f, i) => `${f} = $${i + 1}`).join(', ');
      const values = fields.map(f => req.body[f]);

      const lat = req.body[geometryFields[0]];
      const lng = req.body[geometryFields[1]];

      const result = await query(`
        UPDATE ${tableName}
        SET ${setClause},
            geom = ST_SetSRID(ST_MakePoint($${values.length + 1}, $${values.length + 2}), 4326),
            updated_at = NOW()
        WHERE id = $${values.length + 3}
        RETURNING id, ${selectFields}, ST_AsGeoJSON(geom) as geojson
      `, [...values, lng, lat, req.params.id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Registro não encontrado' });
      }

      res.json({ success: true, data: result.rows[0] });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // DELETE - Remover
  router.delete('/:id', async (req, res) => {
    try {
      const result = await query(`DELETE FROM ${tableName} WHERE id = $1 RETURNING id`, [req.params.id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Registro não encontrado' });
      }

      res.json({ success: true, message: 'Registro removido com sucesso' });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return router;
};

module.exports = { createCRUDRoutes };
