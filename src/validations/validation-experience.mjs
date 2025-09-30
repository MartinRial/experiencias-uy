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
    creator: Joi.string().required(),
    images: Joi.array().items(Joi.string().uri()).optional()
});

// ✅ UPDATE - Todos campos opcionales
export const validateUpdateExperience = Joi.object({
    title: Joi.string().min(3).max(100).optional(),
    description: Joi.string().min(10).max(500).optional(),
    location: Joi.string().min(3).max(100).optional(),
    date: Joi.date().greater('now').optional(),
    price: Joi.number().min(0).optional(),
    capacity: Joi.number().min(1).max(100).optional(),
    category: Joi.string().optional(),
    images: Joi.array().items(Joi.string().uri()).optional()
    
});

export const validateGetExperienceById = Joi.object({
    id: Joi.string()
        .pattern(/^[0-9a-fA-F]{24}$/)  // ✅ Exactamente 24 caracteres hex
        .length(24)                    // ✅ Doble validación de longitud
        .required()
        .messages({
            'string.pattern.base': 'ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)',
            'string.length': 'ID debe tener exactamente 24 caracteres',
            'any.required': 'ID es requerido'
        })
});