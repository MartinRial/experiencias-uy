export const validateRequest = (schema, field) => (req, res, next) => {
    const { error, value } = schema.validate(req[field], { abortEarly: false });
    if (error) {
        const errors = error.details.map(detail => detail.message);
        return res.status(400).json({ success: false, message: "Datos de la solicitud inválidos", errors });
    }
    req[field] = value;
    next();
};
