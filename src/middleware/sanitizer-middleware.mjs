import xss from "xss";

export const xssSanitizer = (req, res, next) => {
    console.log('🛡️ Ejecutando sanitización XSS...');
    
    // Función para sanitizar recursivamente todos los valores de un objeto
    const sanitizeObject = (obj) => {
        for (const key in obj) {
            if (typeof obj[key] === "string") {
                const original = obj[key];
                obj[key] = xss(obj[key]);
                
                // Log si se sanitizó algo
                if (original !== obj[key]) {
                    console.log(`🚨 XSS detectado en ${key}: ${original} → ${obj[key]}`);
                }
            } else if (typeof obj[key] === "object" && obj[key] !== null) {
                sanitizeObject(obj[key]);
            }
        }
    };

    // Sanitizar todas las fuentes de input
    if (req.body) sanitizeObject(req.body);
    if (req.params) sanitizeObject(req.params);
    if (req.query) sanitizeObject(req.query);
    
    console.log('✅ Sanitización XSS completada');
    next();
};