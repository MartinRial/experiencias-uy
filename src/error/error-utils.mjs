export const createError = (message, code) => {
    const error = new Error(message);
    error.statusCode = code;
    error.publicMessage = message;
    return error;
}
