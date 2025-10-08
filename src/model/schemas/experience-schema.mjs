import mongoose from "mongoose";

const experiencesSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String, required: true },
    location: { type: String, required: true },
        
    // ✅ AGREGAR COORDENADAS
    geo: {
        lat: { 
            type: String, 
            required: false,
            match: /^-?([1-8]?[1-9]|[1-9]0)\.{1}\d{1,6}$/  // Validación lat
        },
        lng: { 
            type: String, 
            required: false,
            match: /^-?([1]?[1-7][1-9]|[1]?[1-8][0]|[1-9]?[0-9])\.{1}\d{1,6}$/  // Validación lng
        }
    },
    date: { type: Date, required: true },
    price: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1 },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    images: [{ type: String }],
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true }
}, {
    timestamps: true
}); 

export default experiencesSchema;