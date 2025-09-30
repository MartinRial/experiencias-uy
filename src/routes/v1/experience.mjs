import express from 'express';
import {authMiddleware} from '../../middleware/authmiddleware.mjs';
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
    deleteExperience
} from '../../controllers/v1/experience-controller.mjs';
import { requireCreator } from '../../middleware/rol-validate-middleware.mjs';

const routes = express.Router();


// ✅ RUTAS PÚBLICAS (sin auth)
routes.get("/", getAllExperiences);
routes.get("/:id", validateRequest(validateGetExperienceById, reqValidate.PARAMS), getExperienceById);

// ✅ RUTAS PROTEGIDAS (con auth específico)
routes.post("/", 
    authMiddleware,  // ✅ Auth específico
    requireCreator, 
    fijarUserId, 
    validateRequest(validateCreateExperience, reqValidate.BODY), 
    createExperience
);

routes.put("/:id", 
    authMiddleware,  // ✅ Auth específico
    requireCreator, 
    validateRequest(validateUpdateExperience, reqValidate.BODY),
    validateRequest(validateGetExperienceById, reqValidate.PARAMS),
    updateExperience
);

routes.delete("/:id", 
    authMiddleware,  // ✅ Auth específico
    requireCreator,
    validateRequest(validateGetExperienceById, reqValidate.PARAMS),
    deleteExperience
);

export default routes;