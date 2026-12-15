import Joi from "joi";

const objectId = Joi.string().hex().length(24).required();

export const validateCreateBooking = Joi.object({
    experienceId: objectId,
    numberOfParticipants: Joi.number().integer().min(1).max(50).strict().required(),
    notes: Joi.string().max(500).allow('')
}).required();

export const validateObjectId = Joi.object({ id: objectId });
export const validateExperienceId = Joi.object({ experienceId: objectId });
