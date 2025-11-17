const { createCRUDRoutes } = require('./index');
const router = createCRUDRoutes('placa', 'id, central_id, numero, nome, capacidade_pons, observacoes, created_at, updated_at', []);

// Rota adicional: listar placas por central
router.get('/central/:central_id', async (req, res) => {
  const { query } = require('../config/database');
  try {
    const result = await query('SELECT * FROM placa WHERE central_id = $1 ORDER BY numero', [req.params.central_id]);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
