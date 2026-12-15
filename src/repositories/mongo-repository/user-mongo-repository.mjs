// Importamos el modelo de usuario definido con Mongoose
import User from "../../model/user.mjs";

// Objeto que contiene funciones para interactuar con la base de datos MongoDB
const userMongoRepository = {
    // Obtener todos los usuarios almacenados en la colección
    async getAll() {
        return await User.find();
    },

    // Obtener un usuario específico por su ID
    async getById(id, projection) {
        return await User.findById(id, projection);
    },

    // Buscar un usuario por su dirección de correo electrónico
    async findUserByEmail(email) {
        return await User.findOne({ email });
    },

    // Crear un nuevo usuario con los datos proporcionados
    async create(data) {
        try {
            const user = new User(data);
            const userCreado = await user.save();
            delete userCreado._doc.password; // ✅ ELIMINAR PASSWORD
            return userCreado;
        } catch (error) {
            throw error;
        }
    },

    // Actualizar los datos de un usuario por su ID
    async update(id, data) {
        return await User.findByIdAndUpdate(id, data, { new: true });
    },

    // ✅ NUEVO: Obtener usuario por ID sin password (para perfil)
    async findUserById(id) {
        return await User.findById(id).select('-password');
    },

    // ✅ NUEVO: Actualizar plan del usuario (plus → premium)
    async updateUserPlan(userId, newPlan) {
        
        const updatedUser = await User.findByIdAndUpdate(
            userId, 
            { plan: newPlan }, 
            { 
                new: true,           // Devolver documento actualizado
                select: '-password'  // No incluir contraseña
            }
        );
        
        return updatedUser;
    },

    // Eliminar un usuario por su ID
    async remove(id) {
        return await User.findByIdAndDelete(id);
    }
};  // ✅ COMA CORRECTA AL FINAL DEL OBJETO

// Exporto el repositorio para poder utilizarlo en otras partes de la aplicación
export default userMongoRepository;