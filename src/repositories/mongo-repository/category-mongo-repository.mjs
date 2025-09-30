import Category from '../../model/category.mjs';

const CategoryMongoRepository = {
   

async getCategoryById(id) {
        try {
            return await Category.findById(id);
        } catch (error) {
            throw new Error('Error obteniendo categoría: ' + error.message);
        }
    },



    async getAllCategories() {
        try {
            return await Category.find()
                .select('name description icon')
                .sort('name');
        } catch (error) {
            throw new Error('Error obteniendo categorías: ' + error.message);
        }
    },
};


export default CategoryMongoRepository;