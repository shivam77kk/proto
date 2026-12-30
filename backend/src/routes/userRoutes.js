import { Router } from "express";
import {
  getNextEmployeeId,
  getUser,
  getUsers,
  patchUser,
  postUser,
  removeUser,
} from "../controllers/userController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { mutationLimiter } from "../middlewares/rateLimitMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import {
  createUserSchema,
  listUsersQuerySchema,
  nextEmployeeIdQuerySchema,
  updateUserSchema,
  userIdParamSchema,
} from "../validators/userValidator.js";

const router = Router();

router.use(requireAuth, authorizeRoles("Admin"));

router.get("/next-employee-id", validateRequest({ query: nextEmployeeIdQuerySchema }), getNextEmployeeId);
router.get("/", validateRequest({ query: listUsersQuerySchema }), getUsers);
router.get("/:id", validateRequest({ params: userIdParamSchema }), getUser);
router.post("/", mutationLimiter, validateRequest({ body: createUserSchema }), postUser);
router.patch(
  "/:id",
  mutationLimiter,
  validateRequest({ params: userIdParamSchema, body: updateUserSchema }),
  patchUser
);
router.delete("/:id", mutationLimiter, validateRequest({ params: userIdParamSchema }), removeUser);

export default router;
