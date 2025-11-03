import express from 'express';
import {authMiddleware} from '../../middleware/auth-middleware.mjs';
import { fijarUserId } from '../../middleware/fijar-userid-middleware.mjs';
import { validateRequest } from '../../middleware/validation-middleware.mjs';
import {
    validateCreateExperience,
    validateUpdateExperience,
    validateGetExperienceById
} from '../../validations/validation-experience.mjs';
import reqValidate from "../../constants/request-validate-constants.mjs";
import { 
    createExperience,
    getAllExperiences, 
    getExperienceById, 
    updateExperience, 
    deleteExperience,
    getExperiencesByUser
} from '../../controllers/v1/experience-controller.mjs';
import { requireCreator } from '../../middleware/rol-validate-middleware.mjs';
import { checkExperienceLimit } from '../../middleware/plan-limit-middleware.mjs';

const routes = express.Router();

// ✅ APLICAR AUTH A TODAS LAS RUTAS
routes.use(authMiddleware);

// ✅ TODAS LAS RUTAS AHORA SON PRIVADAS
routes.get("/", getAllExperiences);
routes.get("/:id", validateRequest(validateGetExperienceById, reqValidate.PARAMS), getExperienceById);

// RUTAS QUE REQUIEREN SER CREATOR
routes.post("/", 
    requireCreator, 
    checkExperienceLimit,
    fijarUserId, 
    validateRequest(validateCreateExperience, reqValidate.BODY), 
    createExperience
);

routes.put("/:id", 
    requireCreator, 
    validateRequest(validateUpdateExperience, reqValidate.BODY),
    validateRequest(validateGetExperienceById, reqValidate.PARAMS),
    updateExperience
);

routes.delete("/:id", 
    requireCreator,
    validateRequest(validateGetExperienceById, reqValidate.PARAMS),
    deleteExperience
);
// ✅ Obtener todas las experiencias creadas por un usuario específico (solo para creators)
routes.get(
  "/user/:userId",
  validateRequest(validateGetExperienceById, reqValidate.PARAMS), // valida el formato del userId
  getExperiencesByUser
);

export default routes;