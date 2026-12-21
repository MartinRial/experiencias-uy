import Joi from "joi";

const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).required();

export const validateSignup = Joi.object({
    name: Joi.string().trim().min(3).max(40).required(),
    email,
    password: Joi.string().min(6).max(20).required(),
    role: Joi.string().valid("user", "creator").default("user")
}).required();

export const validateLogin = Joi.object({
    email,
    password: Joi.string().min(3).max(20).required()
}).required();

export const validateUpdateUserPlan = Joi.object({
    plan: Joi.string().valid("premium").optional()
});
