import express from 'express';
import {authMiddleware} from '../../middleware/authmiddleware.mjs';
import { fijarUserId } from '../../middleware/fijar-userid-middleware.mjs'; // ✅ Nombre correcto
import { validateRequest } from '../../middleware/validation-middleware.mjs'; // ✅ Archivo correcto
import {validateCreateExperience} from '../../validations/validation-experience.mjs';
import reqValidate from "../../constants/request-validate-constants.mjs";
import { createExperience } from '../../controllers/v1/experience-controller.mjs'; // ✅ Ruta correcta




const routes = express.Router();
routes.use(authMiddleware); // Aplica el middleware a todas las rutas definidas después de esta línea


routes.post("/", fijarUserId, validateRequest(validateCreateExperience, reqValidate.BODY), createExperience);



export default routes;