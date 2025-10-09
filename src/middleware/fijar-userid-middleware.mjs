export const fijarUserId = (req, res, next) => {
    try {
        
        if (!req.body) req.body = {};

        if (req.user && req.user.id) {
            req.body.userId = req.user.id;
            req.body.creator = req.user.id;  // Mantener esta línea
        }

        next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Error interno'
        });
    }
};
