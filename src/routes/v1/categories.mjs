import express from 'express';
import { getAllCategories, getCategoryById } from '../../controllers/v1/category-controller.mjs';

import { validateRequest } from '../../middleware/validation-middleware.mjs';
import { validateObjectId } from '../../validations/validation-booking.mjs';

const categoriesRouter = express.Router();


categoriesRouter.get('/', getAllCategories);        // GET /api/v1/categories
categoriesRouter.get('/:id', validateRequest(validateObjectId, 'params'), getCategoryById);      // GET /api/v1/categories/:id

export default categoriesRouter;
