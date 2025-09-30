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
        // ✅ USAR LA MISMA CONEXIÓN QUE TU APP (Atlas)
        const mongoUri = `mongodb+srv://${process.env.MONGO_ATLAS_USER}:${process.env.MONGO_ATLAS_PASSWORD}@cluster0.qest2y5.mongodb.net/${process.env.MONGO_ATLAS_DB}?retryWrites=true&w=majority`;
        
        console.log('🔄 Conectando a MongoDB Atlas...');
        await mongoose.connect(mongoUri);
        console.log('✅ Conectado a Atlas');

        // Limpiar categorías existentes
        await Category.deleteMany({});
        console.log('🧹 Categorías anteriores eliminadas de Atlas');

        // Insertar categorías
        const resultado = await Category.insertMany(categorias);
        
        console.log(`\n🎉 ${resultado.length} categorías cargadas en Atlas:`);
        resultado.forEach((cat, index) => {
            console.log(`  ${index + 1}. ${cat.icon} ${cat.name}`);
            console.log(`     ID: ${cat._id}`);
        });

        await mongoose.connection.close();
        console.log('\n✅ Categorías cargadas correctamente en Atlas');
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Error cargando categorías:', error);
        process.exit(1);
    }
}

cargarCategorias();