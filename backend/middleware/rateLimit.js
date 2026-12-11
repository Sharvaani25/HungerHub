const buckets = new Map();

export function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 60, message = 'Too many requests, please try again later.' } = {}) {
    return (req, res, next) => {
        if (process.env.NODE_ENV === 'test') {
            return next();
        }
        const key = `${req.ip || req.headers['x-forwarded-for'] || 'local'}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        const cutoff = now - windowMs;
        const timestamps = (buckets.get(key) || []).filter(ts => ts > cutoff);

        if (timestamps.length >= max) {
            return res.status(429).json({ success: false, message });
        }

        timestamps.push(now);
        buckets.set(key, timestamps);
        next();
    };
}
