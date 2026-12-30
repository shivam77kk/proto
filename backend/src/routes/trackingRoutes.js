import { Router } from "express";
import { getTrackingLogs, removeTrackingLog } from "../controllers/trackingController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { mutationLimiter } from "../middlewares/rateLimitMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import { listTrackingQuerySchema, trackingIdParamSchema } from "../validators/trackingValidator.js";

const router = Router();

router.use(requireAuth);

router.get("/", validateRequest({ query: listTrackingQuerySchema }), getTrackingLogs);
router.delete(
  "/:trackingId",
  authorizeRoles("OperationManager"),
  mutationLimiter,
  validateRequest({ params: trackingIdParamSchema }),
  removeTrackingLog
);

export default router;
