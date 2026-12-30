import { Router } from "express";
import {
  getAdminDashboard,
  getDashboardSummary,
  getOperationsDashboard,
} from "../controllers/dashboardController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";

const router = Router();

router.use(requireAuth);

router.get("/summary", getDashboardSummary);
router.get("/admin", authorizeRoles("Admin"), getAdminDashboard);
router.get("/operations", authorizeRoles("OperationManager"), getOperationsDashboard);

export default router;
