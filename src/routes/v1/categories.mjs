import express from 'express';
import { getAllCategories, getCategoryById } from '../../controllers/v1/category-controller.mjs';

const categoriesRouter = express.Router();


categoriesRouter.get('/', getAllCategories);        // GET /api/v1/categories
categoriesRouter.get('/:id', getCategoryById);      // GET /api/v1/categories/:id

export default categoriesRouter;