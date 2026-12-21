import express from "express";
import { authMiddleware } from "../../middleware/auth-middleware.mjs";
import { requireCreator } from "../../middleware/rol-validate-middleware.mjs";
import { uploadImageBase64, removeImage } from "../../controllers/v1/image-controller.mjs";

const router = express.Router();

router.use(authMiddleware, requireCreator);
router.post("/", uploadImageBase64);
router.delete("/:id", removeImage);

export default router;
