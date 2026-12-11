import express from 'express';
import authMiddleware from '../middleware/auth.js';
import requireRole from '../middleware/role.js';
import {
    listOrders,
    placeOrder,
    updateStatus,
    userOrders,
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
    reorderOrder
} from '../controllers/orderController.js';

const orderRouter = express.Router();

orderRouter.get("/list", authMiddleware, requireRole('admin'), listOrders);
orderRouter.post("/userorders", authMiddleware, userOrders);
orderRouter.post("/place", authMiddleware, placeOrder);
orderRouter.post("/status", authMiddleware, requireRole(['admin', 'vendor']), updateStatus);
orderRouter.post("/verify", verifyOrder);
orderRouter.post("/placecod", authMiddleware, placeOrderCod);
orderRouter.post("/coupon/validate", validateCoupon);
orderRouter.post("/cancel", authMiddleware, cancelOrder);
orderRouter.post("/reorder", authMiddleware, reorderOrder);
orderRouter.post("/vendororders", authMiddleware, vendorOrders);

orderRouter.post("/delivery-orders", authMiddleware, requireRole('delivery'), deliveryOrders);

orderRouter.post('/claim', authMiddleware, requireRole('delivery'), claimOrder);
orderRouter.post('/picked', authMiddleware, requireRole('delivery'), markPicked);
orderRouter.post('/delivered', authMiddleware, requireRole('delivery'), markDelivered);

orderRouter.post('/location/update', authMiddleware, requireRole('delivery'), updateDeliveryLocation);
orderRouter.post('/location', authMiddleware, getDeliveryLocation);

orderRouter.post('/vendor/update-status', authMiddleware, vendorUpdateStatus);

export default orderRouter;
