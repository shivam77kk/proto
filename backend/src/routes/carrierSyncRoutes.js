import { Router } from "express";
import { getSyncJobs, postSyncJob, removeSyncJob } from "../controllers/carrierSyncController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { mutationLimiter } from "../middlewares/rateLimitMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import {
  listSyncJobsQuerySchema,
  syncJobIdParamSchema,
  triggerSyncJobSchema,
} from "../validators/carrierSyncValidator.js";

const router = Router();

router.use(requireAuth);

router.get("/jobs", validateRequest({ query: listSyncJobsQuerySchema }), getSyncJobs);
router.post(
  "/jobs",
  authorizeRoles("Admin", "OperationManager"),
  mutationLimiter,
  validateRequest({ body: triggerSyncJobSchema }),
  postSyncJob
);
router.delete(
  "/jobs/:jobId",
  authorizeRoles("Admin"),
  mutationLimiter,
  validateRequest({ params: syncJobIdParamSchema }),
  removeSyncJob
);

export default router;
