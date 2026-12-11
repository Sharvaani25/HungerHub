import foodModel from "../models/foodModel.js";
import vendorModel from '../models/vendorModel.js';
import fs from 'fs';

const parseVariants = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
};

const listFood = async (req, res) => {
    try {
        const foods = await foodModel.find({});
        res.json({ success: true, data: foods });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const addFood = async (req, res) => {
    try {
        if (!req.file || !req.file.filename) {
            return res.status(400).json({ success: false, message: "Food image is required" });
        }
        const image_filename = `${req.file.filename}`;

        const foodData = {
            name: req.body.name,
            description: req.body.description,
            price: Number(req.body.price),
            category: req.body.category,
            dietary: ['veg', 'non-veg', 'vegan'].includes(req.body.dietary) ? req.body.dietary : 'veg',
            prepTime: req.body.prepTime ? Number(req.body.prepTime) : 20,
            isAvailable: req.body.isAvailable === 'false' ? false : true,
            variants: parseVariants(req.body.variants),
            image: image_filename,
        };
        const vendorId = req.userId || req.body.userId;
        if (vendorId) {
            try {
                const myVendor = await vendorModel.findOne({ ownerId: vendorId });
                if (myVendor && myVendor._id) {
                    foodData.vendorId = String(myVendor._id);
                } else {
                    foodData.vendorId = vendorId;
                }
            } catch (e) {
                foodData.vendorId = vendorId;
            }
        }

        const food = new foodModel(foodData);
        await food.save();
        res.json({ success: true, message: "Food Added", data: food });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const removeFood = async (req, res) => {
    try {
        const food = await foodModel.findById(req.body.id);
        if (!food) return res.status(404).json({ success: false, message: "Food not found" });

        const requesterId = req.userId || req.body.userId;
        if (req.userRole !== 'admin') {
            const myVendor = await vendorModel.findOne({ ownerId: requesterId });
            const owns = myVendor && ((String(food.vendorId) === String(myVendor._id)) || (String(food.vendorId) === String(myVendor.ownerId)));
            const legacyOwns = String(food.vendorId) === String(requesterId);
            if (!owns && !legacyOwns) {
                return res.status(403).json({ success: false, message: "Not authorized to remove this item" });
            }
        }

        if (food.image) {
            fs.unlink(`uploads/${food.image}`, () => { });
        }

        await foodModel.findByIdAndDelete(req.body.id);
        res.json({ success: true, message: "Food Removed" });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const getFoodById = async (req, res) => {
    try {
        const id = req.params.id;
        const food = await foodModel.findById(id);
        if (!food) return res.json({ success: false, message: 'Not found' });
        res.json({ success: true, data: food });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const updateFood = async (req, res) => {
    try {
        const id = req.body.id || req.params.id;
        const food = await foodModel.findById(id);
        if (!food) return res.json({ success: false, message: 'Not found' });

        const requesterId = req.userId || req.body.userId;
        if (!requesterId) return res.status(401).json({ success: false, message: 'Not authorized' });

        if (req.userRole !== 'admin') {
            const myVendor = await vendorModel.findOne({ ownerId: requesterId });
            const owns = myVendor && ((String(food.vendorId) === String(myVendor._id)) || (String(food.vendorId) === String(myVendor.ownerId)));
            const legacyOwns = String(food.vendorId) === String(requesterId);

            if (!owns && !legacyOwns) {
                return res.status(403).json({ success: false, message: 'Not authorized' });
            }
        }

        const updates = {};
        if (req.body.name) updates.name = req.body.name;
        if (req.body.description) updates.description = req.body.description;
        if (req.body.price !== undefined) updates.price = Number(req.body.price);
        if (req.body.category) updates.category = req.body.category;
        if (req.body.dietary && ['veg', 'non-veg', 'vegan'].includes(req.body.dietary)) updates.dietary = req.body.dietary;
        if (req.body.prepTime !== undefined) updates.prepTime = Number(req.body.prepTime);
        if (req.body.isAvailable !== undefined) updates.isAvailable = req.body.isAvailable === 'false' || req.body.isAvailable === false ? false : true;
        if (req.body.variants !== undefined) updates.variants = parseVariants(req.body.variants);

        if (req.file && req.file.filename) {
            try { fs.unlinkSync(`uploads/${food.image}`); } catch (e) {}
            updates.image = req.file.filename;
        }

        const updated = await foodModel.findByIdAndUpdate(id, updates, { new: true });
        res.json({ success: true, message: 'Food updated', data: updated });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const toggleFoodAvailability = async (req, res) => {
    try {
        const id = req.body.id;
        const food = await foodModel.findById(id);
        if (!food) return res.status(404).json({ success: false, message: 'Food not found' });

        const requesterId = req.userId || req.body.userId;
        const myVendor = await vendorModel.findOne({ ownerId: requesterId });
        const owns = myVendor && ((String(food.vendorId) === String(myVendor._id)) || (String(food.vendorId) === String(myVendor.ownerId)));
        const legacyOwns = String(food.vendorId) === String(requesterId);
        if (!owns && !legacyOwns && req.userRole !== 'admin') {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        food.isAvailable = typeof req.body.isAvailable === 'boolean' ? req.body.isAvailable : !food.isAvailable;
        await food.save();
        res.json({ success: true, isAvailable: food.isAvailable, data: food });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const rateFood = async (req, res) => {
    try {
        const { id, rating } = req.body;
        const numericRating = Number(rating);
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
        }
        const food = await foodModel.findById(id);
        if (!food) return res.status(404).json({ success: false, message: 'Food not found' });

        const newCount = (food.ratingCount || 0) + 1;
        const newAvg = ((food.averageRating || 0) * (food.ratingCount || 0) + numericRating) / newCount;

        food.ratingCount = newCount;
        food.averageRating = newAvg;
        await food.save();

        res.json({ success: true, message: 'Rating submitted', data: { averageRating: food.averageRating, ratingCount: food.ratingCount } });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

export { listFood, addFood, removeFood, rateFood, getFoodById, updateFood, toggleFoodAvailability };
