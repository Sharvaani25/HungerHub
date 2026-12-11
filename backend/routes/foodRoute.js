import express from 'express';
import { addFood, listFood, removeFood, rateFood, getFoodById, updateFood, toggleFoodAvailability } from '../controllers/foodController.js';
import authMiddleware from '../middleware/auth.js';
import requireRole from '../middleware/role.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const foodRouter = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

const storage = multer.diskStorage({
    destination: path.join(__dirname, '..', 'uploads'),
    filename: (req, file, cb) => {
        const safeName = String(file.originalname || 'image.png').replace(/[^a-zA-Z0-9._-]/g, '_');
        return cb(null, `${Date.now()}_${safeName}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIME.has(file.mimetype)) {
            return cb(new Error('Only JPG, PNG, WebP, and GIF images are allowed'));
        }
        cb(null, true);
    }
});

foodRouter.get("/list", listFood);
foodRouter.post("/add", authMiddleware, requireRole(['vendor', 'admin']), upload.single('image'), addFood);
foodRouter.post("/rate", authMiddleware, rateFood);
foodRouter.post("/remove", authMiddleware, requireRole(['vendor', 'admin']), removeFood);
foodRouter.post("/toggle-availability", authMiddleware, requireRole(['vendor', 'admin']), toggleFoodAvailability);
foodRouter.get('/item/:id', getFoodById);
foodRouter.post('/update', authMiddleware, requireRole(['vendor', 'admin']), upload.single('image'), updateFood);

export default foodRouter;
