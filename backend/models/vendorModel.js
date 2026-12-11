import mongoose from 'mongoose';

const vendorSchema = new mongoose.Schema({
    name: { type: String, required: true },
    ownerId: { type: String, required: true },
    address: { type: Object, default: {} },
    phone: { type: String },
    cuisine: { type: String, default: 'Multi-Cuisine' },
    openingHours: { type: String, default: '09:00 - 23:00' },
    prepTimeMinutes: { type: Number, default: 25 },
    isOpen: { type: Boolean, default: true },
    isApproved: { type: Boolean, default: true },
    deliveryRequests: {
        type: [{
            userId: String,
            status: String,
            requestedAt: Date,
            respondedAt: Date,
            responderId: String
        }],
        default: []
    },
    deliveryBoys: { type: [String], default: [] }
}, { timestamps: true });

const vendorModel = mongoose.models.vendor || mongoose.model('vendor', vendorSchema);
export default vendorModel;
