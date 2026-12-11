const { spawn } = require('child_process');
const http = require('http');
const supertest = require('supertest');
const path = require('path');

jest.setTimeout(30000);

let serverProc = null;
let baseUrl = null;

function waitForServerOutput(proc, timeout = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server did not start in time')), timeout);
    proc.stdout.on('data', (chunk) => {
      const s = String(chunk);
      const m = s.match(/Server started on http:\/\/localhost:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    });
    proc.on('error', (err) => { clearTimeout(timer); reject(err); });
    proc.on('exit', (code) => { clearTimeout(timer); if (!baseUrl) reject(new Error('Server exited early with code ' + code)); });
  });
}

async function waitForDbReady(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await supertest(url).get('/health');
      if (res.status === 200 && res.body && res.body.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error('DB did not become ready in time');
}

beforeAll(async () => {
  const cwd = path.join(__dirname, '..');
  const env = { ...process.env, PORT: '4599', NODE_ENV: 'test', AUTO_SEED_DEMO: 'false' };
  serverProc = spawn(process.execPath, ['server.js'], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const port = await waitForServerOutput(serverProc, 20000);
  baseUrl = `http://localhost:${port}`;
  await new Promise((resolve, reject) => {
    const req = http.get(baseUrl + '/', (res) => { res.resume(); resolve(); });
    req.on('error', reject);
  });
  await waitForDbReady(baseUrl, 20000);
});

afterAll(() => {
  if (serverProc) {
    try { serverProc.kill(); } catch {}
  }
});

test('health endpoint reports connected DB', async () => {
  const res = await supertest(baseUrl).get('/health').expect(200);
  expect(res.body.ok).toBe(true);
  expect(res.body.db).toBe('connected');
});

test('public registration rejects admin role escalation and supports login + orders flow', async () => {
  const req = supertest(baseUrl);
  const email = `user_${Date.now()}@example.com`;

  const reg = await req.post('/api/user/register').send({
    name: 'Test Customer',
    email,
    password: 'Password123!',
    role: 'admin'
  }).expect(200);

  expect(reg.body.success).toBe(true);
  expect(reg.body.role).toBe('user');
  const token = reg.body.token;

  await req.get('/api/admin/overview')
    .set('Authorization', `Bearer ${token}`)
    .expect(403);

  const me = await req.get('/api/user/me')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);
  expect(me.body.data.email).toBe(email);

  const place = await req.post('/api/order/placecod')
    .set('Authorization', `Bearer ${token}`)
    .send({
      address: { street: '10 Main St', city: 'Bengaluru', phone: '9999999999' },
      items: [{ _id: 'demo_1', name: 'Greek Salad', price: 220, quantity: 2 }],
      notes: 'Leave at door'
    })
    .expect(200);

  expect(place.body.success).toBe(true);
  const orderId = place.body.data._id;
  expect(place.body.data.deliveryOtp).toMatch(/^\d{4}$/);

  const ordersRes = await req.post('/api/order/userorders')
    .set('Authorization', `Bearer ${token}`)
    .send({})
    .expect(200);
  expect(ordersRes.body.data.length).toBe(1);

  const cancelRes = await req.post('/api/order/cancel')
    .set('Authorization', `Bearer ${token}`)
    .send({ orderId })
    .expect(200);
  expect(cancelRes.body.success).toBe(true);
  expect(cancelRes.body.data.status).toBe('Cancelled');

  const reorderRes = await req.post('/api/order/reorder')
    .set('Authorization', `Bearer ${token}`)
    .send({ orderId })
    .expect(200);
  expect(reorderRes.body.success).toBe(true);
  expect(reorderRes.body.cartData.demo_1).toBe(2);
});
