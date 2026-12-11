import express from 'express';
import authMiddleware from '../middleware/auth.js';
import requireRole from '../middleware/role.js';
import {
    getOverview,
    listUsers,
    listAllVendors,
    setVendorApproval,
    listCoupons,
    createCoupon,
    deleteCoupon
} from '../controllers/adminController.js';

const adminRouter = express.Router();

adminRouter.use(authMiddleware, requireRole('admin'));

adminRouter.get('/overview', getOverview);
adminRouter.get('/users', listUsers);
adminRouter.get('/vendors', listAllVendors);
adminRouter.post('/vendor/approve', setVendorApproval);
adminRouter.get('/coupons', listCoupons);
adminRouter.post('/coupon/create', createCoupon);
adminRouter.delete('/coupon/:id', deleteCoupon);

export default adminRouter;
