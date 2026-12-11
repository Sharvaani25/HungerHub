import './node-compat.cjs'
import express from "express"
import cors from 'cors'
import mongoose from 'mongoose'
import { createServer } from 'http'
import { Server as IOServer } from 'socket.io'
import jwt from 'jsonwebtoken'
import vendorModel from './models/vendorModel.js'
import { connectDB } from "./config/db.js"
import userRouter from "./routes/userRoute.js"
import foodRouter from "./routes/foodRoute.js"
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import cartRouter from "./routes/cartRoute.js"
import orderRouter from "./routes/orderRoute.js"
import vendorRouter from "./routes/vendorRoute.js"
import deliveryRouter from "./routes/deliveryRoute.js"
import reviewRouter from "./routes/reviewRoute.js"
import adminRouter from "./routes/adminRoute.js"
import { stripeWebhook } from "./controllers/orderController.js"
import { seedDemoData } from "./scripts/seedDemo.js"

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'hungerhub_local_dev_jwt_secret_key';
}

const app = express()
const port = process.env.PORT || 4000;

app.use(cors())
app.post('/api/order/webhook', express.raw({ type: 'application/json' }), stripeWebhook);
app.use(express.json())

connectDB()
  .then(async () => {
    if (process.env.NODE_ENV !== 'test' && process.env.AUTO_SEED_DEMO !== 'false') {
      try {
        const res = await seedDemoData();
        if (res && res.seeded) console.log(`Demo data seeded (${res.foods} dishes)`);
      } catch (seedErr) {
        console.warn('Auto seed skipped:', seedErr.message);
      }
    }
  })
  .catch((err) => {
    console.error('Database connection failed:', err);
  });

app.use("/api/user", userRouter)
app.use("/api/food", foodRouter)
app.use("/images", express.static(path.join(__dirname, 'uploads')))
app.use("/images", express.static(path.join(__dirname, '..', 'frontend', 'src', 'assets')))
app.use("/api/cart", cartRouter)
app.use("/api/order", orderRouter)
app.use("/api/vendor", vendorRouter)
app.use("/api/delivery", deliveryRouter)
app.use("/api/review", reviewRouter)
app.use("/api/admin", adminRouter)

app.get("/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    ok: ready,
    db: ready ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

app.get("/", (req, res) => {
  res.send("API Working")
});

function printRoutes() {
  try {
    console.log('Registered routes:');
    const routes = [];
    app._router.stack.forEach((middleware) => {
      if (middleware.route) {
        const methods = Object.keys(middleware.route.methods).join(',').toUpperCase();
        routes.push(`${methods} ${middleware.route.path}`);
      } else if (middleware.name === 'router' && middleware.handle && middleware.handle.stack) {
        middleware.handle.stack.forEach((handler) => {
          if (handler.route) {
            const methods = Object.keys(handler.route.methods).join(',').toUpperCase();
            routes.push(`${methods} ${handler.route.path}`);
          }
        });
      }
    });
    routes.forEach(r => console.log('  ', r));
  } catch (e) {
    console.error('Failed to enumerate routes:', e);
  }
}

function tryListen(startPort, attempts = 10) {
  const p = Number(startPort);
  const httpServer = createServer(app);
  const io = new IOServer(httpServer, { cors: { origin: '*' } });
  app.set('io', io);

  io.on('connection', async (socket) => {
    console.log('Socket connected:', socket.id);
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (token) {
        try {
          const payload = jwt.verify(token, process.env.JWT_SECRET);
          const userId = payload.id;
          socket.userId = userId;
          socket.join(`user:${userId}`);
          try {
            const ownerVendor = await vendorModel.findOne({ ownerId: userId });
            if (ownerVendor && ownerVendor._id) {
              socket.join(`vendor:${ownerVendor._id}`);
              socket.join(`vendor-owner:${userId}`);
            }
          } catch (e) {}
          try {
            const assignedVendors = await vendorModel.find({ deliveryBoys: { $in: [String(userId), userId] } });
            if (assignedVendors && assignedVendors.length) {
              assignedVendors.forEach(v => {
                if (v && v._id) socket.join(`vendor:${v._id}`);
              });
            }
          } catch (e) {}
        } catch (e) {
          console.warn('Socket auth failed:', e.message || e);
        }
      }
    } catch (e) {
      console.error('Error during socket connection handling', e);
    }
    socket.on('disconnect', () => console.log('Socket disconnected:', socket.id));
    socket.on('join:order', (data) => {
      try {
        const oid = data && (data.orderId || data.order);
        if (oid) socket.join(`order:${String(oid)}`);
      } catch (e) { console.warn('join:order failed', e); }
    });
    socket.on('leave:order', (data) => {
      try {
        const oid = data && (data.orderId || data.order);
        if (oid) socket.leave(`order:${String(oid)}`);
      } catch (e) { console.warn('leave:order failed', e); }
    });
  });

  httpServer.listen(p, () => {
    console.log(`Server started on http://localhost:${p}`);
    setTimeout(printRoutes, 200);
  });

  httpServer.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.warn(`Port ${p} in use, trying next port...`);
      httpServer.close();
      if (attempts > 0) {
        tryListen(p + 1, attempts - 1);
      } else {
        console.error('All port attempts failed. Please free the port or set a different PORT in .env');
        process.exit(1);
      }
    } else {
      console.error('Server error:', err);
      process.exit(1);
    }
  });
}

tryListen(port, 10);
