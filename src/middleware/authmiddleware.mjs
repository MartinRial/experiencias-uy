// Importa la librería jsonwebtoken para trabajar con JWT
import jwt from "jsonwebtoken";

// Importa las variables de entorno desde un archivo .env
// Esto hace que process.env contenga JWT_SECRET y otras variables
import "dotenv/config";

// Obtiene la clave secreta desde las variables de entorno
// Esta clave se usará para verificar la autenticidad del token JWT
const SECRET = process.env.JWT_SECRET;

// Middleware de autenticación con JWT
export function authMiddleware(req, res, next) {
    // Obtiene el encabezado Authorization de la solicitud
    const authHeader = req.headers.authorization;

    // Si no existe el encabezado, se devuelve un error 401 (No autorizado)
    if (!authHeader) return res.status(401).json({ message: "No token" });

    // El encabezado debe tener el formato "Bearer <token>"
    // Separamos la cadena y obtenemos solo el token (segunda parte)
    const token = authHeader.split(" ")[1];

    try {
        // Verifica que el token sea válido usando la clave secreta
        const decoded = jwt.verify(token, SECRET);

        // Si es válido, guarda la info decodificada en req.user
        // Esto permite acceder a los datos del usuario en las rutas protegidas
        req.user = decoded;

        // Pasa al siguiente middleware o ruta
        next();
    } catch (err) {
        // Si el token es inválido o ha expirado, devuelve error 401
        res.status(401).json({ message: "Token inválido" });
    }
}
