import orderModel from "../models/orderModel.js";
import mongoose from 'mongoose';
import userModel from "../models/userModel.js";
import Stripe from "stripe";
import vendorModel from '../models/vendorModel.js';
import couponModel from '../models/couponModel.js';

const stripeKey = process.env.STRIPE_SECRET_KEY || '';
const stripeConfigured = Boolean(stripeKey && !stripeKey.includes('placeholder') && !stripeKey.includes('your_stripe'));
const stripe = stripeConfigured ? new Stripe(stripeKey) : null;

const currency = "inr";
const deliveryCharge = 50;
const taxRate = 0.05;
const frontend_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

function generateOtp() {
    return String(Math.floor(1000 + Math.random() * 9000));
}

async function computePricing(items = [], promoCode = null) {
    const subtotal = items.reduce((sum, it) => {
        const unit = Number(it.price || 0) + Number(it.variantPriceDelta || 0);
        const qty = Math.max(1, Number(it.quantity || 1));
        return sum + unit * qty;
    }, 0);

    let discount = 0;
    let appliedCode = null;
    if (promoCode && typeof promoCode === 'string') {
        const code = promoCode.trim().toUpperCase();
        const coupon = await couponModel.findOne({ code, isActive: true });
        const notExpired = coupon && (!coupon.expiresAt || new Date(coupon.expiresAt) > new Date());
        if (coupon && notExpired && subtotal >= (coupon.minOrder || 0)) {
            if (coupon.discountType === 'percent') {
                discount = Math.round((subtotal * coupon.discountValue) / 100);
                if (coupon.maxDiscount != null) {
                    discount = Math.min(discount, coupon.maxDiscount);
                }
            } else {
                discount = Math.min(subtotal, coupon.discountValue);
            }
            appliedCode = coupon.code;
        }
    }

    const discountedSubtotal = Math.max(0, subtotal - discount);
    const tax = Math.round(discountedSubtotal * taxRate);
    const deliveryFee = subtotal > 0 ? deliveryCharge : 0;
    const total = discountedSubtotal + tax + deliveryFee;

    return { subtotal, discount, tax, deliveryFee, total, appliedCode };
}

const validateCoupon = async (req, res) => {
    try {
        const { code, subtotal = 0 } = req.body;
        if (!code || typeof code !== 'string') {
            return res.status(400).json({ success: false, message: 'Promo code is required' });
        }
        const normalized = code.trim().toUpperCase();
        const coupon = await couponModel.findOne({ code: normalized, isActive: true });
        if (!coupon) {
            return res.json({ success: false, message: 'Invalid or inactive promo code' });
        }
        if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
            return res.json({ success: false, message: 'Promo code has expired' });
        }
        if (Number(subtotal) < (coupon.minOrder || 0)) {
            return res.json({ success: false, message: `Minimum order of ${coupon.minOrder} required for ${coupon.code}` });
        }

        let discount = 0;
        if (coupon.discountType === 'percent') {
            discount = Math.round((Number(subtotal) * coupon.discountValue) / 100);
            if (coupon.maxDiscount != null) discount = Math.min(discount, coupon.maxDiscount);
        } else {
            discount = Math.min(Number(subtotal), coupon.discountValue);
        }

        res.json({
            success: true,
            data: {
                code: coupon.code,
                description: coupon.description,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
                discount
            }
        });
    } catch (error) {
        console.error('validateCoupon error', error);
        res.status(500).json({ success: false, message: 'Error validating promo code' });
    }
};

const placeOrder = async (req, res) => {
    try {
        if (!stripe) {
            return res.status(400).json({
                success: false,
                message: 'Stripe is not configured on this server. Please use Cash on Delivery or set STRIPE_SECRET_KEY.'
            });
        }

        const items = Array.isArray(req.body.items) ? req.body.items : [];
        if (items.length === 0) {
            return res.status(400).json({ success: false, message: 'Cart is empty' });
        }

        const pricing = await computePricing(items, req.body.promoCode);
        const newOrder = new orderModel({
            userId: req.body.userId,
            items,
            subtotal: pricing.subtotal,
            discount: pricing.discount,
            tax: pricing.tax,
            deliveryFee: pricing.deliveryFee,
            promoCode: pricing.appliedCode,
            amount: pricing.total,
            address: req.body.address,
            notes: req.body.notes || '',
            paymentMethod: 'stripe',
            deliveryOtp: generateOtp(),
            statusHistory: [{ status: 'Food Processing', at: new Date(), note: 'Order placed via Stripe' }]
        });
        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });

        const line_items = items.map((item) => ({
            price_data: {
                currency,
                product_data: {
                    name: item.variantName ? `${item.name} (${item.variantName})` : item.name
                },
                unit_amount: Math.round((Number(item.price) + Number(item.variantPriceDelta || 0)) * 100)
            },
            quantity: item.quantity
        }));

        if (pricing.tax > 0) {
            line_items.push({
                price_data: {
                    currency,
                    product_data: { name: "Tax & Fees" },
                    unit_amount: pricing.tax * 100
                },
                quantity: 1
            });
        }

        line_items.push({
            price_data: {
                currency,
                product_data: { name: "Delivery Charge" },
                unit_amount: pricing.deliveryFee * 100
            },
            quantity: 1
        });

        const session = await stripe.checkout.sessions.create({
            success_url: `${frontend_URL}/verify?success=true&orderId=${newOrder._id}`,
            cancel_url: `${frontend_URL}/verify?success=false&orderId=${newOrder._id}`,
            line_items,
            mode: 'payment',
            metadata: { orderId: String(newOrder._id) }
        });

        newOrder.stripeSessionId = session.id;
        await newOrder.save();

        res.json({ success: true, session_url: session.url });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: error.message || "Error" });
    }
};

const placeOrderCod = async (req, res) => {
    try {
        const items = Array.isArray(req.body.items) ? req.body.items : [];
        if (items.length === 0) {
            return res.status(400).json({ success: false, message: 'Cart is empty' });
        }

        const pricing = await computePricing(items, req.body.promoCode);
        const newOrder = new orderModel({
            userId: req.body.userId,
            items,
            subtotal: pricing.subtotal,
            discount: pricing.discount,
            tax: pricing.tax,
            deliveryFee: pricing.deliveryFee,
            promoCode: pricing.appliedCode,
            amount: pricing.total,
            address: req.body.address,
            notes: req.body.notes || '',
            paymentMethod: 'cod',
            deliveryOtp: generateOtp(),
            payment: true,
            statusHistory: [{ status: 'Food Processing', at: new Date(), note: 'Order placed (Cash on Delivery)' }]
        });
        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });

        res.json({ success: true, message: "Order Placed", data: newOrder });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const stripeWebhook = async (req, res) => {
    if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) {
        return res.status(400).send('Webhook not configured');
    }
    const sig = req.headers['stripe-signature'];
    try {
        const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
        if (event.type === 'checkout.session.completed') {
            const session = event.data.object;
            const orderId = session.metadata && session.metadata.orderId;
            if (orderId) {
                await orderModel.findByIdAndUpdate(orderId, {
                    payment: true,
                    $push: { statusHistory: { status: 'Payment Confirmed', at: new Date(), note: 'Stripe webhook verified' } }
                });
            }
        }
        res.json({ received: true });
    } catch (err) {
        console.error('Stripe webhook error:', err.message);
        res.status(400).send(`Webhook Error: ${err.message}`);
    }
};

const listOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({}).sort({ date: -1 });
        res.json({ success: true, data: orders });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const userOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({ userId: req.body.userId }).sort({ date: -1 });
        res.json({ success: true, data: orders });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

const updateStatus = async (req, res) => {
    try {
        const { orderId, status } = req.body;
        if (!orderId || !status) return res.status(400).json({ success: false, message: 'orderId and status required' });
        await orderModel.findByIdAndUpdate(orderId, {
            status,
            $push: { statusHistory: { status, at: new Date() } }
        });
        res.json({ success: true, message: "Status Updated" });
    } catch (error) {
        res.json({ success: false, message: "Error" });
    }
};

const cancelOrder = async (req, res) => {
    try {
        const requesterId = req.userId || req.body.userId;
        const { orderId, reason } = req.body;
        if (!orderId) return res.status(400).json({ success: false, message: 'orderId required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });

        if (req.userRole !== 'admin' && String(order.userId) !== String(requesterId)) {
            return res.status(403).json({ success: false, message: 'Not authorized to cancel this order' });
        }

        if (['Picked up', 'Delivered', 'Cancelled'].includes(order.status) && req.userRole !== 'admin') {
            return res.json({ success: false, message: `Order cannot be cancelled once ${order.status}` });
        }

        order.status = 'Cancelled';
        order.cancelledAt = new Date();
        order.cancelReason = reason || 'Cancelled by customer';
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({ status: 'Cancelled', at: new Date(), note: order.cancelReason });
        await order.save();

        try {
            const io = req.app.get('io');
            if (io && order.userId) {
                io.to(`user:${order.userId}`).emit('order:update', { orderId: order._id, status: order.status });
            }
        } catch (e) {}

        res.json({ success: true, message: 'Order cancelled', data: order });
    } catch (error) {
        console.error('cancelOrder error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const reorderOrder = async (req, res) => {
    try {
        const userId = req.userId || req.body.userId;
        const { orderId } = req.body;
        if (!orderId) return res.status(400).json({ success: false, message: 'orderId required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
        if (String(order.userId) !== String(userId)) {
            return res.status(403).json({ success: false, message: 'Not authorized' });
        }

        const user = await userModel.findById(userId);
        if (!user) return res.status(404).json({ success: false, message: 'User not found' });

        const cartData = { ...(user.cartData || {}) };
        for (const item of (order.items || [])) {
            const itemId = String(item._id || item.name);
            cartData[itemId] = (cartData[itemId] || 0) + Number(item.quantity || 1);
        }
        await userModel.findByIdAndUpdate(userId, { cartData });

        res.json({ success: true, message: 'Items added to cart', cartData });
    } catch (error) {
        console.error('reorderOrder error', error);
        res.status(500).json({ success: false, message: 'Error' });
    }
};

const vendorUpdateStatus = async (req, res) => {
    try {
        const vendor = await vendorModel.findOne({ ownerId: req.userId });
        if (!vendor) return res.json({ success: false, message: 'Not a vendor' });

        const { orderId, status } = req.body;
        if (!orderId || !status) return res.json({ success: false, message: 'orderId and status required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.json({ success: false, message: 'Order not found' });

        const vendorIdStr = String(vendor._id);
        const ownerIdStr = String(vendor.ownerId);

        const contains = (order.items || []).some(item => {
            const vid = item.vendorId ? String(item.vendorId) : null;
            return vid === vendorIdStr || vid === ownerIdStr;
        });

        if (!contains) return res.json({ success: false, message: 'Not authorized to update this order' });

        order.status = status;
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({ status, at: new Date(), note: `Updated by ${vendor.name}` });
        await order.save();
        try {
            const io = req.app.get('io');
            if (io) {
                const vendorId = vendor._id && String(vendor._id);
                if (vendorId) io.to(`vendor:${vendorId}`).emit('order:update', { orderId: order._id, status: order.status });
                if (vendor.ownerId) io.to(`vendor-owner:${vendor.ownerId}`).emit('order:update', { orderId: order._id, status: order.status });
                if (order.userId) io.to(`user:${order.userId}`).emit('order:update', { orderId: order._id, status: order.status });
            }
        } catch (e) {}
        res.json({ success: true, data: order });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const verifyOrder = async (req, res) => {
    const { orderId, success } = req.body;
    try {
        if (success === "true") {
            await orderModel.findByIdAndUpdate(orderId, { payment: true });
            res.json({ success: true, message: "Paid" });
        } else {
            await orderModel.findByIdAndDelete(orderId);
            res.json({ success: false, message: "Not Paid" });
        }
    } catch (error) {
        res.json({ success: false, message: "Not Verified" });
    }
};

const vendorOrders = async (req, res) => {
    try {
        let { vendorId } = req.body;
        const requesterId = req.userId || req.body.userId;
        if (!vendorId) {
            if (!requesterId) return res.json({ success: false, message: 'vendorId required' });
            const myVendor = await vendorModel.findOne({ ownerId: requesterId });
            if (!myVendor) return res.json({ success: true, data: [] });
            vendorId = myVendor._id.toString();
        }

        const vendorObj = await vendorModel.findById(vendorId);
        const ownerId = vendorObj ? String(vendorObj.ownerId) : null;

        const matchIds = [String(vendorId)];
        if (ownerId && !matchIds.includes(ownerId)) matchIds.push(ownerId);

        const objectIds = matchIds.filter(id => mongoose.Types.ObjectId.isValid(id)).map(id => new mongoose.Types.ObjectId(id));
        const queryIds = [...matchIds, ...objectIds];

        const orders = await orderModel.find({ 'items.vendorId': { $in: queryIds } }).sort({ date: -1 });

        const filteredOrders = orders.map(o => {
            const items = (o.items || []).filter(item => {
                const vid = item.vendorId ? String(item.vendorId) : null;
                const matchesString = vid && matchIds.includes(vid);
                const matchesObjectId = item.vendorId && objectIds.some(oid => {
                    try { return oid.equals(item.vendorId); } catch (e) { return String(oid) === String(item.vendorId); }
                });
                return Boolean(matchesString || matchesObjectId);
            });
            return {
                _id: o._id,
                userId: o.userId,
                items,
                amount: o.amount,
                address: o.address,
                notes: o.notes,
                status: o.status,
                assignedDelivery: o.assignedDelivery,
                claimedBy: o.claimedBy,
                pickedAt: o.pickedAt,
                deliveredAt: o.deliveredAt,
                date: o.date,
                payment: o.payment
            };
        }).filter(o => (o.items || []).length > 0);

        res.json({ success: true, data: filteredOrders });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const deliveryOrders = async (req, res) => {
    try {
        const deliveryUserId = req.body.userId || req.userId;
        if (!deliveryUserId) return res.json({ success: false, message: 'Not authorized' });

        const vendorQueryVals = [String(deliveryUserId)];
        if (mongoose.Types.ObjectId.isValid(String(deliveryUserId))) vendorQueryVals.push(new mongoose.Types.ObjectId(String(deliveryUserId)));
        const vendors = await vendorModel.find({ deliveryBoys: { $in: vendorQueryVals } });
        if (!vendors || vendors.length === 0) return res.json({ success: true, data: [] });

        const matchIds = [];
        vendors.forEach(v => {
            if (v && v._id) {
                const id = String(v._id);
                if (!matchIds.includes(id)) matchIds.push(id);
            }
            if (v && v.ownerId) {
                const oid = String(v.ownerId);
                if (!matchIds.includes(oid)) matchIds.push(oid);
            }
        });

        if (matchIds.length === 0) return res.json({ success: true, data: [] });

        const objectIds = matchIds.filter(id => mongoose.Types.ObjectId.isValid(id)).map(id => new mongoose.Types.ObjectId(id));
        const queryIds = [...matchIds, ...objectIds];

        const orders = await orderModel.find({ 'items.vendorId': { $in: queryIds } }).sort({ date: -1 });

        const filteredOrders = orders.map(o => {
            const items = (o.items || []).filter(item => {
                const vid = item.vendorId ? String(item.vendorId) : null;
                const matchesString = vid && matchIds.includes(vid);
                const matchesObjectId = item.vendorId && objectIds.some(oid => {
                    try { return oid.equals(item.vendorId); } catch (e) { return String(oid) === String(item.vendorId); }
                });
                return Boolean(matchesString || matchesObjectId);
            });
            return {
                _id: o._id,
                userId: o.userId,
                items,
                amount: o.amount,
                address: o.address,
                notes: o.notes,
                status: o.status,
                assignedDelivery: o.assignedDelivery,
                claimedBy: o.claimedBy,
                pickedAt: o.pickedAt,
                deliveredAt: o.deliveredAt,
                date: o.date,
                payment: o.payment
            };
        }).filter(o => (o.items || []).length > 0);

        res.json({ success: true, data: filteredOrders });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const claimOrder = async (req, res) => {
    try {
        const deliveryUserId = req.body.userId || req.userId;
        const { orderId } = req.body;
        if (!deliveryUserId) return res.json({ success: false, message: 'Not authorized' });
        if (!orderId) return res.json({ success: false, message: 'orderId required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.json({ success: false, message: 'Order not found' });

        if (order.claimedBy && order.claimedBy !== deliveryUserId) {
            return res.json({ success: false, message: 'Order already claimed' });
        }

        order.claimedBy = deliveryUserId;
        order.status = 'Accepted by delivery';
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({ status: order.status, at: new Date() });
        await order.save();
        try {
            const io = req.app.get('io');
            if (io) {
                if (order.userId) io.to(`user:${order.userId}`).emit('order:update', { orderId: order._id, status: order.status, claimedBy: order.claimedBy });
                const vendorIds = Array.from(new Set((order.items || []).map(it => it.vendorId).filter(Boolean).map(String)));
                for (const vid of vendorIds) {
                    io.to(`vendor:${vid}`).emit('order:update', { orderId: order._id, status: order.status, claimedBy: order.claimedBy });
                    try { const v = await vendorModel.findById(vid); if (v && v.ownerId) io.to(`vendor-owner:${v.ownerId}`).emit('order:update', { orderId: order._id, status: order.status, claimedBy: order.claimedBy }); } catch (e) {}
                }
            }
        } catch (e) {}
        res.json({ success: true, data: order });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const markPicked = async (req, res) => {
    try {
        const deliveryUserId = req.body.userId || req.userId;
        const { orderId } = req.body;
        if (!deliveryUserId) return res.json({ success: false, message: 'Not authorized' });
        if (!orderId) return res.json({ success: false, message: 'orderId required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.json({ success: false, message: 'Order not found' });
        if (order.claimedBy !== deliveryUserId) return res.json({ success: false, message: 'Not claimed by you' });

        order.pickedAt = new Date();
        order.status = 'Picked up';
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({ status: order.status, at: order.pickedAt });
        await order.save();
        try {
            const io = req.app.get('io');
            if (io) {
                if (order.userId) io.to(`user:${order.userId}`).emit('order:update', { orderId: order._id, status: order.status, pickedAt: order.pickedAt });
                const vendorIds = Array.from(new Set((order.items || []).map(it => it.vendorId).filter(Boolean).map(String)));
                for (const vid of vendorIds) {
                    io.to(`vendor:${vid}`).emit('order:update', { orderId: order._id, status: order.status, pickedAt: order.pickedAt });
                    try { const v = await vendorModel.findById(vid); if (v && v.ownerId) io.to(`vendor-owner:${v.ownerId}`).emit('order:update', { orderId: order._id, status: order.status, pickedAt: order.pickedAt }); } catch (e) {}
                }
            }
        } catch (e) {}
        res.json({ success: true, data: order });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const markDelivered = async (req, res) => {
    try {
        const deliveryUserId = req.body.userId || req.userId;
        const { orderId, otp } = req.body;
        if (!deliveryUserId) return res.json({ success: false, message: 'Not authorized' });
        if (!orderId) return res.json({ success: false, message: 'orderId required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.json({ success: false, message: 'Order not found' });
        if (order.claimedBy !== deliveryUserId) return res.json({ success: false, message: 'Not claimed by you' });

        if (otp && order.deliveryOtp && String(otp).trim() !== String(order.deliveryOtp)) {
            return res.json({ success: false, message: 'Invalid delivery OTP' });
        }

        order.deliveredAt = new Date();
        order.status = 'Delivered';
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({ status: order.status, at: order.deliveredAt });
        await order.save();
        try {
            const io = req.app.get('io');
            if (io) {
                if (order.userId) io.to(`user:${order.userId}`).emit('order:update', { orderId: order._id, status: order.status, deliveredAt: order.deliveredAt });
                const vendorIds = Array.from(new Set((order.items || []).map(it => it.vendorId).filter(Boolean).map(String)));
                for (const vid of vendorIds) {
                    io.to(`vendor:${vid}`).emit('order:update', { orderId: order._id, status: order.status, deliveredAt: order.deliveredAt });
                    try { const v = await vendorModel.findById(vid); if (v && v.ownerId) io.to(`vendor-owner:${v.ownerId}`).emit('order:update', { orderId: order._id, status: order.status, deliveredAt: order.deliveredAt }); } catch (e) {}
                }
            }
        } catch (e) {}
        res.json({ success: true, data: order });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: 'Error' });
    }
};

const updateDeliveryLocation = async (req, res) => {
    try {
        const deliveryUserId = req.body.userId || req.userId;
        const { orderId, lat, lng } = req.body;
        if (!deliveryUserId) return res.json({ success: false, message: 'Not authorized' });
        if (!orderId || lat == null || lng == null) return res.json({ success: false, message: 'orderId, lat and lng required' });

        const order = await orderModel.findById(orderId);
        if (!order) return res.json({ success: false, message: 'Order not found' });

        if (order.claimedBy && String(order.claimedBy) !== String(deliveryUserId) && order.assignedDelivery && String(order.assignedDelivery) !== String(deliveryUserId)) {
            return res.json({ success: false, message: 'Not authorized to update location for this order' });
        }

        order.deliveryLocation = { lat: Number(lat), lng: Number(lng), updatedAt: new Date(), userId: String(deliveryUserId) };
        await order.save();
        try {
            const io = req.app.get('io');
            const payload = { orderId: order._id, lat: order.deliveryLocation.lat, lng: order.deliveryLocation.lng, updatedAt: order.deliveryLocation.updatedAt };
            if (io) {
                io.to(`order:${String(order._id)}`).emit('order:location', payload);
                if (order.userId) io.to(`user:${order.userId}`).emit('order:location', payload);
            }
        } catch (e) { console.warn('emit order:location failed', e); }

        res.json({ success: true, data: order.deliveryLocation });
    } catch (error) {
        console.error('updateDeliveryLocation error', error);
        res.json({ success: false, message: 'Error' });
    }
};

const getDeliveryLocation = async (req, res) => {
    try {
        const { orderId } = req.body;
        if (!orderId) return res.json({ success: false, message: 'orderId required' });
        const requesterId = req.body.userId || req.userId;
        if (!requesterId) return res.json({ success: false, message: 'Not authorized' });

        const order = await orderModel.findById(orderId, { deliveryLocation: 1, userId: 1, claimedBy: 1, assignedDelivery: 1, items: 1 });
        if (!order) return res.json({ success: false, message: 'Order not found' });

        let authorized = false;
        if (order.userId && String(order.userId) === String(requesterId)) authorized = true;
        if (order.claimedBy && String(order.claimedBy) === String(requesterId)) authorized = true;
        if (order.assignedDelivery && String(order.assignedDelivery) === String(requesterId)) authorized = true;

        if (!authorized) {
            const myVendors = await vendorModel.find({ ownerId: requesterId });
            if (myVendors && myVendors.length > 0) {
                const matchIds = [];
                myVendors.forEach(v => {
                    if (v && v._id) matchIds.push(String(v._id));
                    if (v && v.ownerId) matchIds.push(String(v.ownerId));
                });
                if (matchIds.length > 0) {
                    for (const item of (order.items || [])) {
                        const vid = item.vendorId ? String(item.vendorId) : null;
                        if (vid && matchIds.includes(vid)) {
                            authorized = true;
                            break;
                        }
                    }
                }
            }
        }

        if (!authorized) return res.json({ success: false, message: 'Not authorized to view location' });

        res.json({ success: true, data: order.deliveryLocation || null });
    } catch (error) {
        console.error('getDeliveryLocation error', error);
        res.json({ success: false, message: 'Error' });
    }
};

export {
    placeOrder,
    listOrders,
    userOrders,
    updateStatus,
    verifyOrder,
    placeOrderCod,
    vendorOrders,
    deliveryOrders,
    claimOrder,
    markPicked,
    markDelivered,
    vendorUpdateStatus,
    updateDeliveryLocation,
    getDeliveryLocation,
    validateCoupon,
    cancelOrder,
    reorderOrder,
    stripeWebhook
};
