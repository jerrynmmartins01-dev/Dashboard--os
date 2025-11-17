/**
 * Configuração do Banco de Dados PostgreSQL + PostGIS
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'fiber_network_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Teste de conexão
pool.on('connect', () => {
  console.log('✓ Conectado ao banco de dados PostgreSQL');
});

pool.on('error', (err) => {
  console.error('✗ Erro no pool de conexões:', err);
  process.exit(-1);
});

// Função auxiliar para queries
const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Query executada', { text, duration, rows: res.rowCount });
    return res;
  } catch (error) {
    console.error('Erro na query:', error);
    throw error;
  }
};

// Função para transações
const getClient = async () => {
  const client = await pool.connect();
  const query = client.query.bind(client);
  const release = client.release.bind(client);

  // Timeout de transação
  const timeout = setTimeout(() => {
    console.error('Cliente não liberado após 5 segundos!');
  }, 5000);

  client.release = () => {
    clearTimeout(timeout);
    client.release();
  };

  return { query, release };
};

module.exports = {
  pool,
  query,
  getClient,
};
