import userModel from '../models/userModel.js';

const requireRole = (roles) => {
    const allowed = Array.isArray(roles) ? roles : [roles];
    return async (req, res, next) => {
        try {
            const userId = req.userId || req.body.userId;
            if (!userId) return res.status(401).json({ success: false, message: 'Not authorized' });
            const user = await userModel.findById(userId);
            if (!user) return res.status(401).json({ success: false, message: 'User not found' });
            if (!allowed.includes(user.role)) {
                return res.status(403).json({ success: false, message: 'Insufficient permissions' });
            }
            req.userRole = user.role;
            next();
        } catch (error) {
            console.error(error);
            res.status(500).json({ success: false, message: 'Error' });
        }
    };
};

export default requireRole;
