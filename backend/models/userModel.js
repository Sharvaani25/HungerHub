import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
    label: { type: String, default: "Home" },
    firstName: { type: String, default: "" },
    lastName: { type: String, default: "" },
    email: { type: String, default: "" },
    street: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, default: "" },
    zipcode: { type: String, default: "" },
    country: { type: String, default: "India" },
    phone: { type: String, required: true },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null }
}, { _id: true });

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    cartData: { type: Object, default: {} },
    role: { type: String, enum: ['user', 'vendor', 'delivery', 'admin'], default: 'user' },
    favorites: { type: [String], default: [] },
    savedAddresses: { type: [addressSchema], default: [] },
    isAvailable: { type: Boolean, default: true },
    resetToken: { type: String, default: null },
    resetTokenExpiry: { type: Date, default: null }
}, { minimize: false });

const userModel = mongoose.models.user || mongoose.model("user", userSchema);
export default userModel;
