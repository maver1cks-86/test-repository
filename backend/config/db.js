const { Pool } = require('pg');
require('dotenv').config();

const DEFAULT_CONNECTION_TIMEOUT_MS = 10000;
const DEFAULT_IDLE_TIMEOUT_MS = 30000;
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');

const parseTimeout = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const getQueryParam = (connectionString, key) => {
  if (!connectionString || !connectionString.includes('?')) {
    return null;
  }

  const query = connectionString.slice(connectionString.indexOf('?') + 1);
  return new URLSearchParams(query).get(key);
};

const getSslConfig = (connectionString) => {
  if (!connectionString) {
    return {
      rejectUnauthorized: false,
    };
  }

  try {
    const url = new URL(connectionString);
    const sslMode = getQueryParam(connectionString, 'sslmode') ?? url.searchParams.get('sslmode');
    const socketHost = getQueryParam(connectionString, 'host') ?? url.searchParams.get('host');
    const isSocketConnection = Boolean(socketHost && decodeURIComponent(socketHost).startsWith('/'));
    const isLocalHost = ['localhost', '127.0.0.1', '::1', ''].includes(url.hostname);
    const shouldDisableSsl = sslMode === 'disable' || isSocketConnection || isLocalHost;

    if (shouldDisableSsl) {
      return false;
    }
  } catch {
    const sslMode = getQueryParam(connectionString, 'sslmode');
    const socketHost = getQueryParam(connectionString, 'host');
    const isSocketConnection = Boolean(socketHost && decodeURIComponent(socketHost).startsWith('/'));
    const shouldDisableSsl = sslMode === 'disable' || isSocketConnection;

    if (shouldDisableSsl) {
      return false;
    }

    // Keep default SSL behavior when URL parsing is not possible.
  }

  return {
    rejectUnauthorized: false,
  };
};

const getConnectionString = () => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    return undefined;
  }

  return databaseUrl;
};

const connectionString = getConnectionString() ?? process.env.DATABASE_URL;

const pool = new Pool({
  connectionString,
  ssl: getSslConfig(connectionString),
  family: 4,
  connectionTimeoutMillis: parseTimeout(
    process.env.DB_CONNECTION_TIMEOUT_MS,
    DEFAULT_CONNECTION_TIMEOUT_MS
  ),
  idleTimeoutMillis: parseTimeout(
    process.env.DB_IDLE_TIMEOUT_MS,
    DEFAULT_IDLE_TIMEOUT_MS
  ),
});

pool.on("connect", () => {
  console.log("Connected to PostgreSQL");
});

pool.on("error", (err) => {
  console.error("Unexpected error on idle client", err);
  process.exit(1);
});

module.exports = pool;
