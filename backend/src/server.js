import http from "node:http";
import { createApp } from "./app.js";
import { closeDatabase, pingDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { purgeStaleSessions } from "./services/authService.js";
import { logger } from "./utils/logger.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let server;
let sessionPurgeTimer;
let shuttingDown = false;

async function startServer() {
  await pingDatabase();
  purgeStaleSessions().catch((err) => {
    logger.warn("Initial session purge skipped", { error: err });
  });
  sessionPurgeTimer = setInterval(() => {
    purgeStaleSessions().catch((err) => {
      logger.warn("Scheduled session purge failed", { error: err });
    });
  }, 24 * 60 * 60 * 1000);
  sessionPurgeTimer.unref();

  const app = createApp();
  server = http.createServer(app);

  // Long-running timeout alignment for future AI RPA carrier sync calls
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = Math.max(env.RPA_TIMEOUT_MS + 30_000, 120_000);

  // Return clean HTTP 400 on malformed raw HTTP requests instead of leaving sockets hanging
  server.on("clientError", (err, socket) => {
    if (err?.code === "ECONNRESET" || !socket.writable) {
      return;
    }
    socket.end("HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n{\"success\":false,\"message\":\"Malformed HTTP request.\",\"code\":\"BAD_REQUEST\"}");
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(env.PORT, env.HOST, resolve);
  });

  logger.info("ClearPort CHA API listening", {
    url: `http://${env.HOST}:${env.PORT}`,
    env: env.NODE_ENV,
    database: env.DB_NAME,
    automationEnabled: env.RPA_ENABLED,
  });
}

async function gracefulShutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("Shutting down gracefully", { signal });

  const forceTimer = setTimeout(() => {
    logger.fatal("Forced shutdown timeout exceeded", { timeoutMs: SHUTDOWN_TIMEOUT_MS });
    server?.closeAllConnections?.();
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();

  try {
    if (sessionPurgeTimer) {
      clearInterval(sessionPurgeTimer);
    }
    if (server) {
      server.closeIdleConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDatabase();
    clearTimeout(forceTimer);
    process.exit(exitCode);
  } catch (err) {
    logger.error("Shutdown error", { error: err });
    clearTimeout(forceTimer);
    process.exit(1);
  }
}

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT", 0);
});
process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM", 0);
});
process.on("unhandledRejection", (reason) => {
  logger.fatal("Unhandled promise rejection", {
    error: reason instanceof Error ? reason : String(reason),
  });
  void gracefulShutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
  logger.fatal("Uncaught exception", { error: err });
  void gracefulShutdown("uncaughtException", 1);
});

startServer().catch((err) => {
  logger.fatal("Failed to start backend server", { error: err });
  process.exit(1);
});
