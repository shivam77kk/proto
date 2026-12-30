import { Router } from "express";
import healthRoutes from "./healthRoutes.js";
import publicRoutes from "./publicRoutes.js";
import authRoutes from "./authRoutes.js";
import userRoutes from "./userRoutes.js";
import shippingCompanyRoutes from "./shippingCompanyRoutes.js";
import containerRoutes from "./containerRoutes.js";
import trackingRoutes from "./trackingRoutes.js";
import dashboardRoutes from "./dashboardRoutes.js";
import carrierSyncRoutes from "./carrierSyncRoutes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/public", publicRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/shipping-companies", shippingCompanyRoutes);
router.use("/containers", containerRoutes);
router.use("/tracking", trackingRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/carrier-sync", carrierSyncRoutes);

export default router;
