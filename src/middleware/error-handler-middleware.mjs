export const errorHandler = (err, req, res, next) => {
    console.error('💥 Error capturado:', err.message);
    
    const statusCode = err.statusCode || 500;
    
    // Errores específicos de Mongoose
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            details: Object.values(err.errors).map(e => e.message)
        });
    }
    
    // MongoDB duplicate key
    if (err.code === 11000) {
        return res.status(409).json({
            success: false,
            message: 'Ya existe un registro con esos datos'
        });
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            success: false,
            message: 'Token inválido'
        });
    }
    
    // Error personalizado
    res.status(statusCode).json({
        success: false,
        message: err.message
    });
};