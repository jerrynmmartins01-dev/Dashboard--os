/**
 * ROTAS OTDR - Detecção de Rompimentos
 */

const express = require('express');
const router = express.Router();
const otdrService = require('../services/otdrService');

/**
 * POST /api/otdr/calcular
 * Calcula ponto de rompimento baseado em medição OTDR
 */
router.post('/calcular', async (req, res) => {
  try {
    const {
      central_id,
      placa_id,
      pon_id,
      distancia_medida_metros,
      margem_erro_metros,
      usuario
    } = req.body;

    // Validação
    if (!central_id || !pon_id || !distancia_medida_metros) {
      return res.status(400).json({
        error: 'Campos obrigatórios: central_id, pon_id, distancia_medida_metros'
      });
    }

    const resultado = await otdrService.calcularRompimento({
      central_id,
      placa_id,
      pon_id,
      distancia_medida_metros: parseFloat(distancia_medida_metros),
      margem_erro_metros: parseFloat(margem_erro_metros) || 3,
      usuario: usuario || 'system'
    });

    res.json(resultado);
  } catch (error) {
    console.error('Erro ao calcular OTDR:', error);
    res.status(500).json({
      error: 'Erro ao calcular ponto de rompimento',
      message: error.message
    });
  }
});

/**
 * GET /api/otdr/historico
 * Busca histórico de medições OTDR
 */
router.get('/historico', async (req, res) => {
  try {
    const { central_id, placa_id, pon_id, limit } = req.query;

    const historico = await otdrService.buscarHistorico({
      central_id,
      placa_id,
      pon_id,
      limit: parseInt(limit) || 50
    });

    res.json({
      success: true,
      total: historico.length,
      data: historico
    });
  } catch (error) {
    console.error('Erro ao buscar histórico OTDR:', error);
    res.status(500).json({
      error: 'Erro ao buscar histórico',
      message: error.message
    });
  }
});

module.exports = router;
