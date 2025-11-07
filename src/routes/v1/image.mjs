// routes/v1/image.mjs
import express from "express";
import { uploadImageBase64, removeImage } from "../../controllers/v1/image-controller.mjs";

const router = express.Router();

// Subir imagen desde base64
router.post("/", uploadImageBase64);

// Eliminar imagen
router.delete("/:id", removeImage);

export default router;
