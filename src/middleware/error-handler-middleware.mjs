export const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    let status = 500;
    let message = "Error interno del servidor";
    if (err.publicMessage && err.statusCode < 500) {
        status = err.statusCode;
        message = err.publicMessage;
    } else if (err.code === 11000) {
        status = 409;
        message = "Ya existe un registro con esos datos";
    } else if (err.name === "ValidationError" || err.name === "CastError" || err.type === "entity.parse.failed") {
        status = 400;
        message = "Datos de la solicitud inválidos";
    } else if (err.type === "entity.too.large") {
        status = 413;
        message = "Solicitud demasiado grande";
    } else if (err.statusCode >= 500 && err.statusCode <= 599) {
        status = err.statusCode;
    }
    res.status(status).json({ success: false, message });
};
