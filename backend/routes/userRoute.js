import express from 'express';
import {
    loginUser,
    registerUser,
    forgotPassword,
    resetPassword,
    googleOAuthCallback,
    getProfile,
    toggleFavorite,
    getFavorites,
    getAddresses,
    addAddress,
    deleteAddress,
    toggleAvailability
} from '../controllers/userController.js';
import authMiddleware from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const userRouter = express.Router();

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 40, message: 'Too many authentication attempts. Please try again shortly.' });

userRouter.post("/register", authLimiter, registerUser);
userRouter.post("/login", authLimiter, loginUser);
userRouter.post("/forgot-password", authLimiter, forgotPassword);
userRouter.post("/reset-password", authLimiter, resetPassword);

userRouter.get('/auth/google', (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    if (!clientId || !redirectUri) {
        return res.status(400).json({ success: false, message: 'Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_REDIRECT_URI in your environment.' });
    }
    const scope = encodeURIComponent('profile email');
    let stateObj = {};
    if (req.query && req.query.role && ['user', 'vendor', 'delivery'].includes(req.query.role)) {
        stateObj.role = req.query.role;
    }
    const stateParam = Object.keys(stateObj).length ? `&state=${encodeURIComponent(JSON.stringify(stateObj))}` : '';
    const url = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&prompt=consent${stateParam}`;
    if (req.query && req.query.debug === '1') {
        return res.json({ success: true, url });
    }
    const accept = req.headers.accept || '';
    if (accept.indexOf('application/json') !== -1) {
        return res.json({ success: true, url });
    }
    return res.redirect(url);
});

userRouter.get('/auth/google/callback', googleOAuthCallback);
userRouter.get('/me', authMiddleware, getProfile);

userRouter.get('/favorites', authMiddleware, getFavorites);
userRouter.post('/favorites/toggle', authMiddleware, toggleFavorite);

userRouter.get('/addresses', authMiddleware, getAddresses);
userRouter.post('/addresses', authMiddleware, addAddress);
userRouter.delete('/addresses/:id', authMiddleware, deleteAddress);

userRouter.post('/availability', authMiddleware, toggleAvailability);

export default userRouter;
