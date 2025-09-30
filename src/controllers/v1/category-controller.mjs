import categoryRepository from "../../repositories/category-repository.mjs";

// ✅ Agregar debug para ver qué se importa
console.log('📝 category-controller - categoryRepository importado:', categoryRepository);
console.log('📝 category-controller - getAllCategories disponible:', !!categoryRepository?.getAllCategories);

export const getAllCategories = async (req, res) => {
    try {
        console.log('🔄 getAllCategories ejecutándose...');
        console.log('📝 categoryRepository en runtime:', !!categoryRepository);
        console.log('📝 getAllCategories función:', !!categoryRepository?.getAllCategories);
        
        if (!categoryRepository) {
            throw new Error('categoryRepository is null or undefined');
        }
        
        if (!categoryRepository.getAllCategories) {
            throw new Error('getAllCategories function not found in repository');
        }
        
        const categories = await categoryRepository.getAllCategories();
        console.log('✅ Categorías obtenidas:', categories?.length || 0);
        
        return res.status(200).json({
            success: true,
            data: categories,
            total: categories.length
        });
        
    } catch (error) {
        console.error('[getAllCategories] Error completo:', error);
        return res.status(500).json({
            success: false,
            message: 'Error obteniendo categorías',
            error: error.message
        });
    }
};

export const getCategoryById = async (req, res) => {
    try {
        const { id } = req.params;
        const category = await categoryRepository.getCategoryById(id);
        
        if (!category) {
            return res.status(404).json({
                success: false,
                message: 'Categoría no encontrada'
            });
        }
        
        return res.status(200).json({
            success: true,
            data: category
        });
        
    } catch (error) {
        console.error('[getCategoryById] Error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error obteniendo categoría'
        });
    }
};