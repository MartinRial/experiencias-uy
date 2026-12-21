import categoryRepository from "../../repositories/category-repository.mjs";
import { createError } from "../../error/error-utils.mjs";

export const getAllCategories = async (req, res) => {
    const categories = await categoryRepository.getAllCategories();
    res.json({ success: true, data: categories, total: categories.length });
};

export const getCategoryById = async (req, res) => {
    const category = await categoryRepository.getCategoryById(req.params.id);
    if (!category) throw createError("Categoría no encontrada", 404);
    res.json({ success: true, data: category });
};
