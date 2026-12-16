import { pathToFileURL } from 'node:url';

export const categorias = [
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

export async function cargarCategorias(Category) {
    let insertadas = 0;
    for (const categoria of categorias) {
        const now = new Date();
        // Desactivar el updatedAt automático evita modificar categorías que ya existían.
        const result = await Category.updateOne(
            { name: categoria.name },
            { $setOnInsert: { ...categoria, createdAt: now, updatedAt: now } },
            { upsert: true, timestamps: false, runValidators: true }
        );
        insertadas += result.upsertedCount;
    }
    return insertadas;
}

async function main() {
    const { connectMongo } = await import('../src/config/mongo-config.mjs');
    const { default: Category } = await import('../src/model/category.mjs');
    try {
        await connectMongo();
        const insertadas = await cargarCategorias(Category);
        console.log(`Categorías insertadas: ${insertadas}`);
    } finally {
        await Category.db.close();
    }
}

// Importar la función para pruebas no carga el entorno ni abre conexiones.
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    main().catch(() => {
        console.error('No se pudo completar la carga de categorías.');
        process.exitCode = 1;
    });
}
