import express from 'express';
import { signup,login } from '../../controllers/v1/auth-controller.mjs';
import { validateLogin } from '../../validations/validation-user.mjs';
import { validateSignup } from '../../validations/validation-user.mjs';
import { validateRequest } from '../../middleware/validation-middleware.mjs';
import reqValidate from '../../constants/request-validate-constants.mjs';


const rutasPublicas = express.Router();

rutasPublicas.post("/signup",validateRequest(validateSignup, reqValidate.BODY), signup);
rutasPublicas.post("/login",validateRequest(validateLogin, reqValidate.BODY), login);


export default rutasPublicas;