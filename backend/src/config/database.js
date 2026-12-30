import mysql from "mysql2/promise";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

const LOOPBACK_DB_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

function resolveSslOption() {
  if (env.DB_SSL === true) {
    return { rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED };
  }
  if (env.DB_SSL === false) {
    return undefined;
  }
  // Local dev MySQL uses caching_sha2_password with a self-signed cert; connecting
  // over TLS avoids cold-reboot auth failures without enabling allowPublicKeyRetrieval.
  if (!env.isProduction && LOOPBACK_DB_HOSTS.has(env.DB_HOST.toLowerCase())) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

const sslOption = resolveSslOption();

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ...(sslOption ? { ssl: sslOption } : {}),
  connectionLimit: env.DB_CONNECTION_LIMIT,
  connectTimeout: 10_000,
  waitForConnections: true,
  queueLimit: 0,
  charset: "utf8mb4",
  timezone: "Z",
  dateStrings: false,
  decimalNumbers: true,
  multipleStatements: false,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
});

// Force every MySQL session onto UTC so CURRENT_TIMESTAMP(3) matches JS UTC writes
pool.on("connection", (rawConnection) => {
  rawConnection.query("SET time_zone = '+00:00'", (err) => {
    if (err) {
      logger.error("Failed to enforce UTC timezone on MySQL connection", { error: err });
    }
  });
});

export async function pingDatabase() {
  const connection = await pool.getConnection();
  try {
    await connection.query("SELECT 1 AS ok");
    return true;
  } finally {
    connection.release();
  }
}

const RETRYABLE_TXN_ERRORS = new Set(["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"]);

export async function withTransaction(work, { maxRetries = 3, poolRef = pool } = {}) {
  const attempts = Math.max(1, Math.floor(maxRetries));
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const connection = await poolRef.getConnection();
    let destroyConnection = false;
    try {
      await connection.beginTransaction();
      const result = await work(connection);
      await connection.commit();
      return result;
    } catch (err) {
      if (err?.fatal) {
        destroyConnection = true;
      } else {
        try {
          await connection.rollback();
        } catch (rollbackErr) {
          if (rollbackErr?.fatal) {
            destroyConnection = true;
          }
          logger.warn("Transaction rollback failed", { error: rollbackErr });
        }
      }
      if (RETRYABLE_TXN_ERRORS.has(err?.code) && attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
        continue;
      }
      throw err;
    } finally {
      if (destroyConnection && typeof connection.destroy === "function") {
        connection.destroy();
      } else {
        connection.release();
      }
    }
  }
}

export async function closeDatabase() {
  await pool.end();
}
