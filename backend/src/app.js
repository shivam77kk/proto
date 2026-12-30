import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { corsOptions } from "./config/corsConfig.js";
import { env } from "./config/env.js";
import { csrfOriginMiddleware } from "./middlewares/csrfOriginMiddleware.js";
import { errorMiddleware } from "./middlewares/errorMiddleware.js";
import { notFoundMiddleware } from "./middlewares/notFoundMiddleware.js";
import { globalApiLimiter } from "./middlewares/rateLimitMiddleware.js";
import { attachRequestId, requestLoggerMiddleware } from "./middlewares/requestLoggerMiddleware.js";
import apiRoutes from "./routes/index.js";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  app.set("etag", false);
  if (env.isProduction) {
    app.set("trust proxy", 1);
  }

  app.use(attachRequestId);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "default-src": ["'none'"],
          "frame-ancestors": ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: "same-site" },
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      hsts: env.isProduction ? { maxAge: 31536000, includeSubDomains: true } : false,
    })
  );

  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: "100kb", strict: true }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));

  // Prevent browser/proxy caching of authenticated API responses
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    next();
  });

  app.use(csrfOriginMiddleware);
  app.use(requestLoggerMiddleware);
  app.use("/api", globalApiLimiter);

  app.use("/api", apiRoutes);

  // Express 5 compatible catch-all 404 + centralized safe error handler
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

export default createApp;
