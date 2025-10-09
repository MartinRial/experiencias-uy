import mongoose from 'mongoose';
import Category from '../src/model/category.mjs';
import 'dotenv/config';

const categorias = [
    {
        name: 'Aventura',
        description: 'Deportes extremos y actividades al aire libre',
        icon: '🏔️'
    },
    {
        name: 'Gastronomía',
        description: 'Experiencias culinarias y gastronómicas',
        icon: '🍽️'
    },
    {
        name: 'Cultura',
        description: 'Tours culturales y patrimonio histórico',
        icon: '🏛️'
    },
    {
        name: 'Naturaleza',
        description: 'Turismo rural y contacto con la naturaleza',
        icon: '🌿'
    }
];

async function cargarCategorias() {
    try {
        const mongoUri = `mongodb+srv://${process.env.MONGO_ATLAS_USER}:${process.env.MONGO_ATLAS_PASSWORD}@cluster0.qest2y5.mongodb.net/${process.env.MONGO_ATLAS_DB}?retryWrites=true&w=majority`;
        
        await mongoose.connect(mongoUri);

        await Category.deleteMany({});

        // Insertar categorías
        const resultado = await Category.insertMany(categorias);
        
        resultado.forEach((cat, index) => {
        });

        await mongoose.connection.close();
        process.exit(0);
        
    } catch (error) {
        process.exit(1);
    }
}

cargarCategorias();