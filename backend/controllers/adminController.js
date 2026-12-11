import userModel from '../models/userModel.js';
import vendorModel from '../models/vendorModel.js';
import orderModel from '../models/orderModel.js';
import couponModel from '../models/couponModel.js';

const getOverview = async (req, res) => {
    try {
        const [usersCount, vendorsCount, orders] = await Promise.all([
            userModel.countDocuments(),
            vendorModel.countDocuments(),
            orderModel.find({}).sort({ date: -1 }).limit(100)
        ]);
        const revenue = orders
            .filter(o => o.status !== 'Cancelled')
            .reduce((sum, o) => sum + Number(o.amount || 0), 0);

        res.json({
            success: true,
            data: {
                usersCount,
                vendorsCount,
                ordersCount: orders.length,
                revenue,
                recentOrders: orders.slice(0, 20)
            }
        });
    } catch (error) {
        console.error('admin getOverview error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const listUsers = async (req, res) => {
    try {
        const users = await userModel.find({}, { password: 0, resetToken: 0, resetTokenExpiry: 0 }).sort({ _id: -1 });
        res.json({ success: true, data: users });
    } catch (error) {
        console.error('admin listUsers error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const listAllVendors = async (req, res) => {
    try {
        const vendors = await vendorModel.find({}).sort({ createdAt: -1 });
        res.json({ success: true, data: vendors });
    } catch (error) {
        console.error('admin listAllVendors error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const setVendorApproval = async (req, res) => {
    try {
        const { vendorId, isApproved } = req.body;
        if (!vendorId) return res.status(400).json({ success: false, message: 'vendorId required' });
        const vendor = await vendorModel.findByIdAndUpdate(vendorId, { isApproved: Boolean(isApproved) }, { new: true });
        if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });
        res.json({ success: true, data: vendor });
    } catch (error) {
        console.error('admin setVendorApproval error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const listCoupons = async (req, res) => {
    try {
        const coupons = await couponModel.find({}).sort({ createdAt: -1 });
        res.json({ success: true, data: coupons });
    } catch (error) {
        console.error('admin listCoupons error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const createCoupon = async (req, res) => {
    try {
        const { code, description, discountType, discountValue, minOrder, maxDiscount, expiresAt } = req.body;
        if (!code || !discountType || !discountValue) {
            return res.status(400).json({ success: false, message: 'code, discountType and discountValue required' });
        }
        const coupon = new couponModel({
            code: String(code).trim().toUpperCase(),
            description: description || '',
            discountType,
            discountValue: Number(discountValue),
            minOrder: Number(minOrder || 0),
            maxDiscount: maxDiscount != null && maxDiscount !== '' ? Number(maxDiscount) : null,
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            isActive: true
        });
        await coupon.save();
        res.json({ success: true, data: coupon });
    } catch (error) {
        console.error('admin createCoupon error', error);
        res.status(400).json({ success: false, message: error.message || 'Error creating coupon' });
    }
};

const deleteCoupon = async (req, res) => {
    try {
        await couponModel.findByIdAndDelete(req.params.id);
        res.json({ success: true, message: 'Coupon deleted' });
    } catch (error) {
        console.error('admin deleteCoupon error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

export { getOverview, listUsers, listAllVendors, setVendorApproval, listCoupons, createCoupon, deleteCoupon };
