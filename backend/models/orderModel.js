import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    items: { type: Array, required: true },
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 50 },
    promoCode: { type: String, default: null },
    amount: { type: Number, required: true },
    address: { type: Object, required: true },
    notes: { type: String, default: "" },
    status: { type: String, default: "Food Processing" },
    statusHistory: {
        type: [{
            status: String,
            at: { type: Date, default: Date.now },
            note: String
        }],
        default: []
    },
    assignedDelivery: { type: String, default: null },
    claimedBy: { type: String, default: null },
    deliveryOtp: { type: String, default: null },
    deliveryLocation: {
        lat: { type: Number },
        lng: { type: Number },
        updatedAt: { type: Date },
        userId: { type: String }
    },
    pickedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: null },
    date: { type: Date, default: Date.now },
    paymentMethod: { type: String, enum: ['cod', 'stripe'], default: 'cod' },
    stripeSessionId: { type: String, default: null },
    payment: { type: Boolean, default: false }
});

const orderModel = mongoose.models.order || mongoose.model("order", orderSchema);
export default orderModel;
