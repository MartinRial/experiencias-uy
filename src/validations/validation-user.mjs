import Joi from "joi"

export const validateSignup = Joi.object({
    name: Joi.string().min(3).max(40).required(),
    email: Joi.string().regex(/.+@.+\..+/).required(),
    password: Joi.string().min(3).max(20).required(),
    role: Joi.string().valid('user', 'creator').optional(),
    plan: Joi.string().valid('plus', 'premium').optional()
});


export const validateLogin = Joi.object({
    email: Joi.string().regex(/.+@.+\..+/).required(),
    password: Joi.string().min(3).max(20).required()
});


export const validateUpdateUserPlan = Joi.object({
    plan: Joi.string().valid('premium').optional()
});