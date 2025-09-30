import Joi from 'joi';

export const validateCreateExperience = Joi.object({
    title: Joi.string().min(3).max(100).required(),
    description: Joi.string().min(10).max(500).required(),
    location: Joi.string().min(3).max(100).required(),
    date: Joi.date().greater('now').required(),
    price: Joi.number().min(0).required(),
    capacity: Joi.number().min(1).max(100).required(),
    category: Joi.string().required(),
    userId: Joi.string().required(),
    creator: Joi.string().required(),  // ✅ AGREGAR ESTA LÍNEA
    images: Joi.array().items(Joi.string().uri()).optional()
});

export const validateGetExperiencesById = Joi.object({
    id: Joi.string().required()
});