import categoryRepository from "../../repositories/category-repository.mjs";



export const getAllCategories = async (req, res) => {
    try {
       
        if (!categoryRepository) {
            throw new Error('categoryRepository is null or undefined');
        }
        
        if (!categoryRepository.getAllCategories) {
            throw new Error('getAllCategories function not found in repository');
        }
        
        const categories = await categoryRepository.getAllCategories();
        
        return res.status(200).json({
            success: true,
            data: categories,
            total: categories.length
        });
        
    } catch (error) {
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
        return res.status(500).json({
            success: false,
            message: 'Error obteniendo categoría'
        });
    }
};