import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: true,
        unique: true,
        trim: true,
        maxlength: 50
    },
    description: { 
        type: String, 
        required: true,
        maxlength: 200
    },
    icon: { 
        type: String,
        maxlength: 10
    }
}, {
    timestamps: true // Agrega createdAt y updatedAt automáticamente
});

// ✅ SOLO exportar el schema, NO el model
export default categorySchema;