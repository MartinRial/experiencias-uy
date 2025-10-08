import express from 'express';
import { signup, login } from '../../controllers/v1/auth-controller.mjs';
import { validateLogin } from '../../validations/validation-user.mjs';
import { validateSignup } from '../../validations/validation-user.mjs';
import { validateRequest } from '../../middleware/validation-middleware.mjs';
import reqValidate from '../../constants/request-validate-constants.mjs';
import { loginRateLimit } from '../../middleware/rate-limit-middleware.mjs';  // ✅ AGREGAR

const rutasPublicas = express.Router();

// ✅ APLICAR RATE LIMIT:
rutasPublicas.post("/signup", 
    loginRateLimit,                                           // ✅ 5 intentos/15min
    validateRequest(validateSignup, reqValidate.BODY), 
    signup
);

rutasPublicas.post("/login", 
    loginRateLimit,                                           // ✅ 5 intentos/15min
    validateRequest(validateLogin, reqValidate.BODY), 
    login
);

export default rutasPublicas;