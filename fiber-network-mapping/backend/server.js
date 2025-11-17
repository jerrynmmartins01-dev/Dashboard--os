/**
 * SERVIDOR BACKEND - SISTEMA DE MAPEAMENTO DE REDE DE FIBRA ÓPTICA
 * API RESTful para gerenciamento de rede FTTH/GPON
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const bodyParser = require('body-parser');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// ============================================================================
// MIDDLEWARES
// ============================================================================

// Segurança
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Compressão
app.use(compression());

// Body parser
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutos
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Muitas requisições deste IP, tente novamente mais tarde.'
});
app.use('/api/', limiter);

// Logging simples
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// ============================================================================
// ROTAS
// ============================================================================

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Importar rotas
const centralOpticaRoutes = require('./routes/centralOptica');
const placaRoutes = require('./routes/placa');
const ponRoutes = require('./routes/pon');
const caixaEmendaRoutes = require('./routes/caixaEmenda');
const caixaDerivacaoRoutes = require('./routes/caixaDerivacao');
const ctoRoutes = require('./routes/cto');
const ptoRoutes = require('./routes/pto');
const rotaRoutes = require('./routes/rota');
const otdrRoutes = require('./routes/otdr');
const splitterRoutes = require('./routes/splitter');
const clienteRoutes = require('./routes/cliente');
const exportRoutes = require('./routes/export');

// Registrar rotas
app.use('/api/central-optica', centralOpticaRoutes);
app.use('/api/placa', placaRoutes);
app.use('/api/pon', ponRoutes);
app.use('/api/caixa-emenda', caixaEmendaRoutes);
app.use('/api/caixa-derivacao', caixaDerivacaoRoutes);
app.use('/api/cto', ctoRoutes);
app.use('/api/pto', ptoRoutes);
app.use('/api/rota', rotaRoutes);
app.use('/api/otdr', otdrRoutes);
app.use('/api/splitter', splitterRoutes);
app.use('/api/cliente', clienteRoutes);
app.use('/api/export', exportRoutes);

// Rota raiz
app.get('/', (req, res) => {
  res.json({
    message: 'API - Sistema de Mapeamento de Rede de Fibra Óptica',
    version: '1.0.0',
    documentation: '/api/docs',
    endpoints: {
      'Central Óptica': '/api/central-optica',
      'Placas': '/api/placa',
      'PONs': '/api/pon',
      'Caixa de Emenda': '/api/caixa-emenda',
      'Caixa de Derivação': '/api/caixa-derivacao',
      'CTO': '/api/cto',
      'PTO': '/api/pto',
      'Rotas': '/api/rota',
      'OTDR': '/api/otdr',
      'Splitters': '/api/splitter',
      'Clientes': '/api/cliente',
      'Exportar': '/api/export'
    }
  });
});

// ============================================================================
// TRATAMENTO DE ERROS
// ============================================================================

// 404
app.use((req, res) => {
  res.status(404).json({
    error: 'Endpoint não encontrado',
    path: req.path
  });
});

// Erro global
app.use((err, req, res, next) => {
  console.error('Erro:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Erro interno do servidor',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// ============================================================================
// INICIAR SERVIDOR
// ============================================================================

app.listen(PORT, () => {
  console.log('='.repeat(60));
  console.log('🚀 Servidor iniciado com sucesso!');
  console.log(`📡 API rodando em: http://localhost:${PORT}`);
  console.log(`🌍 Ambiente: ${process.env.NODE_ENV || 'development'}`);
  console.log('='.repeat(60));
});

// Tratamento de sinais
process.on('SIGTERM', () => {
  console.log('SIGTERM recebido, encerrando servidor...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT recebido, encerrando servidor...');
  process.exit(0);
});

module.exports = app;
