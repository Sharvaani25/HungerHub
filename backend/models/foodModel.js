import mongoose from "mongoose";

const foodSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    price: { type: Number, required: true },
    image: { type: String, required: true },
    category: { type: String, required: true },
    dietary: { type: String, enum: ['veg', 'non-veg', 'vegan'], default: 'veg' },
    prepTime: { type: Number, default: 20 },
    isAvailable: { type: Boolean, default: true },
    variants: {
        type: [{
            name: { type: String, required: true },
            priceDelta: { type: Number, default: 0 }
        }],
        default: []
    },
    averageRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    vendorId: { type: String, required: false }
});

const foodModel = mongoose.models.food || mongoose.model("food", foodSchema);
export default foodModel;
