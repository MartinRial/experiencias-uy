export const validateRoleMiddleware = (...allowedRoles) => {
    return (req, res, next) => {
        
        if (!req.user) {
            return res.status(401).json({ 
                success: false,
                message: "Token requerido. Debes estar logueado." 
            });
        }

        
        const userRole = req.user.role;
        const hasRole = allowedRoles.includes(userRole);
        
        if (!hasRole) {
            return res.status(403).json({ 
                success: false,
                message: `Acceso denegado. Se requiere rol: ${allowedRoles.join(' o ')}.` 
            });
        }
        
        next();
    };
};

// ✅ HELPERS CORREGIDOS (solo roles que existen)
export const requireCreator = validateRoleMiddleware('creator');
export const requireUser = validateRoleMiddleware('user');  // ← CAMBIO: solo 'user'
export const requireAnyRole = validateRoleMiddleware('creator', 'user');  // ← SIN 'admin'

