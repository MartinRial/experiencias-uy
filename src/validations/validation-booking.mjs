import Joi from "joi";

export const validateCreateBooking = Joi.object({
    experienceId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required(),
    numberOfParticipants: Joi.number().integer().min(1).max(50).required(),
    notes: Joi.string().max(500).optional().allow('')
});

export const validateObjectId = Joi.object({
    id: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required()
});

export const validateExperienceId = Joi.object({
    experienceId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required()
});