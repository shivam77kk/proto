import { Router } from "express";
import { getMe, getSession, login, logout, logoutAll, register } from "../controllers/authController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { authLimiter } from "../middlewares/rateLimitMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import { loginSchema, registerSchema } from "../validators/authValidator.js";

const router = Router();

router.post("/register", authLimiter, validateRequest({ body: registerSchema }), register);
router.post("/login", authLimiter, validateRequest({ body: loginSchema }), login);
router.post("/logout", logout);
router.post("/logout-all", requireAuth, logoutAll);
router.get("/session", getSession);
router.get("/me", requireAuth, getMe);

export default router;
