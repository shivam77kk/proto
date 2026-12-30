import { Router } from "express";
import {
  getShippingCompanies,
  getShippingCompany,
  patchShippingCompany,
  postShippingCompany,
  removeShippingCompany,
} from "../controllers/shippingCompanyController.js";
import { requireAuth } from "../middlewares/authMiddleware.js";
import { mutationLimiter } from "../middlewares/rateLimitMiddleware.js";
import { authorizeRoles } from "../middlewares/roleMiddleware.js";
import { validateRequest } from "../middlewares/validateMiddleware.js";
import {
  companyIdParamSchema,
  createCompanySchema,
  deleteCompanyBodySchema,
  deleteCompanyQuerySchema,
  listCompaniesQuerySchema,
  updateCompanySchema,
} from "../validators/shippingCompanyValidator.js";

const router = Router();

router.use(requireAuth);

router.get("/", validateRequest({ query: listCompaniesQuerySchema }), getShippingCompanies);
router.get("/:id", validateRequest({ params: companyIdParamSchema }), getShippingCompany);

router.post(
  "/",
  authorizeRoles("Admin"),
  mutationLimiter,
  validateRequest({ body: createCompanySchema }),
  postShippingCompany
);
router.patch(
  "/:id",
  authorizeRoles("Admin"),
  mutationLimiter,
  validateRequest({ params: companyIdParamSchema, body: updateCompanySchema }),
  patchShippingCompany
);
router.delete(
  "/:id",
  authorizeRoles("Admin"),
  mutationLimiter,
  validateRequest({
    params: companyIdParamSchema,
    query: deleteCompanyQuerySchema,
    body: deleteCompanyBodySchema,
  }),
  removeShippingCompany
);

export default router;
