import Joi from 'joi';

// Validación para crear una nueva experiencia
export const validateCreateExperience = Joi.object({
    title: Joi.string().required(),
    description: Joi.string().required(),
    location: Joi.string().required(),
    
    // ✅ VALIDACIÓN GEO
    geo: Joi.object({
        lat: Joi.string().optional(),
        lng: Joi.string().optional()
    }).optional(),
    
    date: Joi.date().iso().required(),
    price: Joi.number().positive().required(),
    capacity: Joi.number().positive().required(),
    category: Joi.string().hex().length(24).required(),
    images: Joi.array().items(Joi.string().uri()).optional(), // ✅ COMA AGREGADA
    
    // ✅ PERMITIR CAMPOS QUE SE AGREGAN AUTOMÁTICAMENTE
    userId: Joi.string().optional(),
    creator: Joi.string().optional()
}).unknown(false); // ✅ No permitir campos desconocidos

// Validación para actualizar experiencia
export const validateUpdateExperience = Joi.object({
    title: Joi.string().min(3).max(100).optional(),
    description: Joi.string().min(10).max(500).optional(),
    location: Joi.string().min(3).max(100).optional(),
    
    // ✅ GEO EN UPDATE TAMBIÉN
    geo: Joi.object({
        lat: Joi.string().optional(),
        lng: Joi.string().optional()
    }).optional(),
    
    date: Joi.date().greater('now').optional(),
    price: Joi.number().min(0).optional(),
    capacity: Joi.number().min(1).max(100).optional(),
    category: Joi.string().optional(),
    images: Joi.array().items(Joi.string().uri()).optional(), // ✅ COMA AGREGADA
    
    // ✅ PERMITIR CAMPOS AUTOMÁTICOS EN UPDATE TAMBIÉN
    userId: Joi.string().optional(),
    creator: Joi.string().optional()
}).unknown(false);

// Validación para obtener una experiencia por ID
export const validateGetExperienceById = Joi.object({
    id: Joi.string()
        .pattern(/^[0-9a-fA-F]{24}$/)
        .length(24)
        .required()
        .messages({
            'string.pattern.base': 'ID debe ser un ObjectId válido de MongoDB (24 caracteres hexadecimales)',
            'string.length': 'ID debe tener exactamente 24 caracteres',
            'any.required': 'ID es requerido'
        })
});