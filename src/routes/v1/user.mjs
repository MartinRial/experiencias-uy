import express from "express";
import authMiddleware from '../../middleware/auth-middleware.mjs';           // ✅ Default import
import { validateRequest } from '../../middleware/validation-middleware.mjs';
import { validateUpdateUserPlan } from '../../validations/validation-user.mjs';
import reqValidate from "../../constants/request-validate-constants.mjs";
import { requireCreator } from '../../middleware/rol-validate-middleware.mjs';
import { updatePlan } from '../../controllers/v1/user-controller.mjs';      // ✅ Agregar v1


const routes = express.Router();

routes.patch("/update-plan",
    authMiddleware,
    requireCreator,
    validateRequest(validateUpdateUserPlan, reqValidate.BODY),  
    updatePlan
);

export default routes;