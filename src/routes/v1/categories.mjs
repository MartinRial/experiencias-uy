import express from 'express';
import { getAllCategories, getCategoryById } from '../../controllers/v1/category-controller.mjs';

const categoriesRouter = express.Router();
console.log('✅ Ruta de categorías cargada'); // ✅ Debug


// Solo rutas de consulta (según la letra del obligatorio)
categoriesRouter.get('/', getAllCategories);        // GET /api/v1/categories
categoriesRouter.get('/:id', getCategoryById);      // GET /api/v1/categories/:id

export default categoriesRouter;