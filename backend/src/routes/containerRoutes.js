import { Router } from "express";
import {
  getContainer,
  getContainers,
  patchContainer,
  patchContainerStatus,
  postContainer,
  removeContainer,
} from "../controllers/containerController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { mutationLimiter } from "../middlewares/rateLimitMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import {
  containerIdParamSchema,
  createContainerSchema,
  listContainersQuerySchema,
  updateContainerSchema,
  updateContainerStatusSchema,
} from "../validators/containerValidator.js";

const router = Router();

router.use(requireAuth);

router.get("/", validateRequest({ query: listContainersQuerySchema }), getContainers);
router.get("/:containerId", validateRequest({ params: containerIdParamSchema }), getContainer);

router.post(
  "/",
  authorizeRoles("OperationManager"),
  mutationLimiter,
  validateRequest({ body: createContainerSchema }),
  postContainer
);
router.patch(
  "/:containerId",
  authorizeRoles("OperationManager"),
  mutationLimiter,
  validateRequest({ params: containerIdParamSchema, body: updateContainerSchema }),
  patchContainer
);
router.patch(
  "/:containerId/status",
  authorizeRoles("OperationManager"),
  mutationLimiter,
  validateRequest({ params: containerIdParamSchema, body: updateContainerStatusSchema }),
  patchContainerStatus
);
router.delete(
  "/:containerId",
  authorizeRoles("OperationManager"),
  mutationLimiter,
  validateRequest({ params: containerIdParamSchema }),
  removeContainer
);

export default router;
