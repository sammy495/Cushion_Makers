/**
 * End-to-end API test. Safe to run repeatedly.
 *
 * Before each run it restores its own starting state:
 *  - re-enables the demo products that a previous run disabled,
 *  - removes leftover TEST- products,
 *  - tops up inventory to the seeded stock levels,
 *  - switches public price visibility off.
 *
 * Run the API first (npm run dev), then: npm run test:api
 */
import 'dotenv/config';

const API = process.env.API_URL ?? 'http://localhost:4000/api';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

// Stock levels the seed creates. Restored before every run.
const SEEDED_STOCK: Record<string, number> = {
  'Rexine': 60,
  'Waterproof Fabric': 12,
  'Foam': 60,
  'MS Pipe': 8,
  'LED Accessories': 14,
};

let passed = 0;
const failures: string[] = [];

async function call(method: string, path: string, opts: { token?: string; body?: unknown; form?: FormData } = {}) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${API}${path}`, { method, headers, body });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, json };
}

async function check(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failures.push(`${name}: ${(err as Error).message}`);
    console.log(`  FAIL  ${name}\n        ${(err as Error).message}`);
  }
}

function expect(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

const near = (a: number, b: number, tol = 0.01) => Math.abs(a - b) <= tol;

/** Brings the database back to the seeded starting state so the test can be repeated. */
async function restoreStartingState(token: string) {
  console.log('Restoring starting state');

  // 1. Remove leftover test products from an interrupted run.
  const all = await call('GET', '/products?scope=admin&pageSize=100', { token });
  for (const p of all.json.items as any[]) {
    if (p.sku.startsWith('TEST-')) await call('DELETE', `/products/${p.id}`, { token });
  }

  // 2. Re-enable every DEMO product that an earlier run disabled.
  const refreshed = await call('GET', '/products?scope=admin&pageSize=100', { token });
  for (const p of refreshed.json.items as any[]) {
    if (p.sku.startsWith('DEMO-') && !p.isActive) {
      await call('PUT', `/products/${p.id}`, { token, body: { isActive: true } });
    }
  }

  // 3. Top up inventory to the seeded levels.
  const inv = (await call('GET', '/inventory', { token })).json as any[];
  for (const item of inv) {
    const target = SEEDED_STOCK[item.name];
    if (target !== undefined && Number(item.currentStock) !== target) {
      await call('PUT', `/inventory/${item.id}`, { token, body: { currentStock: target } });
    }
  }

  // 4. Public prices hidden, as in the seeded state.
  await call('PUT', '/settings', { token, body: { pricesVisible: 'false' } });
  console.log('  done\n');
}

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in backend/.env');
  console.log(`Testing ${API}\n`);

  const login = await call('POST', '/auth/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  if (login.status !== 200) throw new Error(`Owner login failed (status ${login.status}). Check ADMIN_EMAIL / ADMIN_PASSWORD in .env`);
  let token: string = login.json.token;

  await restoreStartingState(token);

  let vehicles: any[] = [];
  let products: any[] = [];
  const bajaj = () => vehicles.find((v) => v.slug === 'bajaj-re-auto');
  const force = () => vehicles.find((v) => v.slug === 'force-traveller');
  const jupiter = () => vehicles.find((v) => v.slug === 'tvs-jupiter');
  const prod = (sku: string) => products.find((p) => p.sku === sku);

  console.log('Health and public catalogue');
  await check('GET /health reports database connected', async () => {
    const r = await call('GET', '/health');
    expect(r.status === 200 && r.json.database === 'connected', `status ${r.status}`);
  });
  await check('GET /vehicles returns the six example vehicles', async () => {
    const r = await call('GET', '/vehicles');
    expect(r.status === 200, `status ${r.status}`);
    vehicles = r.json;
    expect(vehicles.length >= 6, `expected >= 6 vehicles, got ${vehicles.length}`);
  });
  await check('GET /products (public) lists active products', async () => {
    const r = await call('GET', '/products?pageSize=100');
    expect(r.status === 200, `status ${r.status}`);
    products = r.json.items;
    expect(products.length >= 6, `expected seeded products, got ${products.length}`);
  });
  await check('Public prices are hidden while pricesVisible is false', async () => {
    expect(products.every((p) => p.sellingPrice === null), 'a price leaked to the public listing');
  });
  await check('Public search filters by vehicle', async () => {
    const r = await call('GET', `/products?vehicleId=${bajaj().id}&pageSize=100`);
    expect(r.json.items.every((p: any) => p.vehicles.some((v: any) => v.vehicleId === bajaj().id)), 'incompatible product returned');
  });
  await check('Public search by text finds seat covers', async () => {
    const r = await call('GET', '/products?q=seat');
    expect(r.json.items.length >= 1, 'no matches for "seat"');
  });
  await check('Admin scope requires login', async () => {
    const r = await call('GET', '/products?scope=admin');
    expect(r.status === 403 || r.status === 401, `expected 401/403, got ${r.status}`);
  });

  console.log('\nAuthentication');
  await check('Wrong password is rejected with 401', async () => {
    const r = await call('POST', '/auth/login', { body: { email: ADMIN_EMAIL, password: 'wrong-password-123' } });
    expect(r.status === 401, `status ${r.status}`);
  });
  await check('Protected order list rejects anonymous users', async () => {
    const r = await call('GET', '/orders');
    expect(r.status === 401, `status ${r.status}`);
  });
  await check('Owner login returns a JWT', async () => {
    expect(typeof token === 'string' && token.length > 20, 'no token');
  });
  await check('GET /auth/me returns the owner', async () => {
    const r = await call('GET', '/auth/me', { token });
    expect(r.status === 200 && r.json.user.role === 'ADMIN', `status ${r.status}`);
  });
  await check('Admin product listing shows prices', async () => {
    const r = await call('GET', '/products?scope=admin&pageSize=100', { token });
    expect(r.status === 200 && r.json.items.some((p: any) => p.sellingPrice !== null), 'admin view has no prices');
  });

  console.log('\nQuotations and pricing');
  await check('Incompatible product is rejected with 422', async () => {
    const r = await call('POST', '/quotations', {
      body: { customerName: 'Test Customer', vehicleId: jupiter().id, items: [{ productId: prod('DEMO-WP-002').id, quantity: 1 }] },
    });
    expect(r.status === 422, `status ${r.status}`);
  });
  await check('Unknown vehicle is rejected with 404', async () => {
    const r = await call('POST', '/quotations', {
      body: { customerName: 'Test Customer', vehicleId: 999999, items: [{ productId: prod('DEMO-WP-002').id, quantity: 1 }] },
    });
    expect(r.status === 404, `status ${r.status}`);
  });
  let quote: any;
  await check('Valid quotation is priced by the server and gets a 4-digit code', async () => {
    const r = await call('POST', '/quotations', {
      body: {
        customerName: 'Ramesh Patil',
        customerPhone: '9876543210',
        vehicleId: bajaj().id,
        items: [
          { productId: prod('DEMO-WP-002').id, quantity: 1 },
          { productId: prod('DEMO-LED-004').id, quantity: 2 },
        ],
      },
    });
    expect(r.status === 201, `status ${r.status} ${JSON.stringify(r.json)}`);
    quote = r.json;
    expect(/^\d{4}$/.test(quote.order.orderCode), `bad code ${quote.order.orderCode}`);
    expect(quote.subtotal === 6700, `expected subtotal 6700, got ${quote.subtotal}`);
    expect(quote.hasEstimateItems === false, 'no estimate items expected');
  });
  await check('Price ignores any client-supplied price', async () => {
    const r = await call('POST', '/quotations', {
      body: { customerName: 'Price Test', vehicleId: bajaj().id, items: [{ productId: prod('DEMO-MS-003').id, quantity: 1 }], unitPrice: 1 } as any,
    });
    expect(r.status === 201 && r.json.subtotal === 2200, `subtotal ${r.json?.subtotal}`);
  });
  await check('Custom-estimate product is flagged, not priced', async () => {
    const r = await call('POST', '/quotations', {
      body: { customerName: 'Estimate Test', vehicleId: force().id, items: [{ productId: prod('DEMO-VAN-005').id, quantity: 1 }] },
    });
    expect(r.status === 201 && r.json.hasEstimateItems === true && r.json.subtotal === 0, `unexpected ${JSON.stringify(r.json?.subtotal)}`);
  });
  await check('Duplicate order codes are never issued', async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const r = await call('POST', '/quotations', {
        body: { customerName: `Batch ${i}`, vehicleId: bajaj().id, items: [{ productId: prod('DEMO-MS-003').id, quantity: 1 }] },
      });
      codes.add(r.json.order.orderCode);
    }
    expect(codes.size === 5, 'duplicate code generated');
  });

  console.log('\nPOS, inventory and payments');
  const invBefore = (await call('GET', '/inventory', { token })).json as any[];
  const stockOf = (rows: any[], name: string) => Number(rows.find((r) => r.name === name).currentStock);
  const wpBefore = stockOf(invBefore, 'Waterproof Fabric');
  const ledBefore = stockOf(invBefore, 'LED Accessories');

  await check('POS lookup by 4-digit code finds the quotation', async () => {
    const r = await call('GET', `/orders/code/${quote.order.orderCode}`, { token });
    expect(r.status === 200 && r.json.status === 'QUOTED', `status ${r.status}`);
  });
  await check('Completing without a payment mode is rejected', async () => {
    const r = await call('PUT', `/orders/${quote.order.id}/status`, { token, body: { status: 'COMPLETED' } });
    expect(r.status === 422, `status ${r.status}`);
  });
  await check('Completing with UPI records payment and deducts materials', async () => {
    const r = await call('PUT', `/orders/${quote.order.id}/status`, { token, body: { status: 'COMPLETED', paymentMode: 'UPI' } });
    expect(r.status === 200 && r.json.status === 'COMPLETED' && r.json.paymentStatus === 'PAID', `status ${r.status} ${JSON.stringify(r.json)}`);
    expect(Number(r.json.amountPaid) === 6700, `amountPaid ${r.json.amountPaid}`);
  });
  await check('Inventory deducted with wastage (hood: 4 m × 1.12 = 4.48 m; LED: 2 × 1.05 = 2.10)', async () => {
    const after = (await call('GET', '/inventory', { token })).json as any[];
    const wpUsed = wpBefore - stockOf(after, 'Waterproof Fabric');
    const ledUsed = ledBefore - stockOf(after, 'LED Accessories');
    expect(near(wpUsed, 4.48), `waterproof used ${wpUsed}`);
    expect(near(ledUsed, 2.1), `LED used ${ledUsed}`);
  });
  await check('Completed order cannot be completed twice', async () => {
    const r = await call('PUT', `/orders/${quote.order.id}/status`, { token, body: { status: 'COMPLETED', paymentMode: 'CASH' } });
    expect(r.status === 409, `status ${r.status}`);
  });
  await check('Insufficient stock rolls back the whole completion', async () => {
    const big = await call('POST', '/quotations', {
      body: { customerName: 'Bulk Order', vehicleId: bajaj().id, items: [{ productId: prod('DEMO-WP-002').id, quantity: 10 }] },
    });
    const before = stockOf((await call('GET', '/inventory', { token })).json as any[], 'Waterproof Fabric');
    const r = await call('PUT', `/orders/${big.json.order.id}/status`, { token, body: { status: 'COMPLETED', paymentMode: 'CASH' } });
    expect(r.status === 409, `expected 409 insufficient stock, got ${r.status}`);
    const after = stockOf((await call('GET', '/inventory', { token })).json as any[], 'Waterproof Fabric');
    expect(near(before, after), 'stock changed despite failed completion');
    const order = await call('GET', `/orders/code/${big.json.order.orderCode}`, { token });
    expect(order.json.status === 'QUOTED', 'order status changed despite failed completion');
  });
  await check('Udhaar completion leaves payment pending, then settles', async () => {
    const q = await call('POST', '/quotations', {
      body: { customerName: 'Udhaar Customer', vehicleId: bajaj().id, items: [{ productId: prod('DEMO-MS-003').id, quantity: 1 }] },
    });
    const done = await call('PUT', `/orders/${q.json.order.id}/status`, { token, body: { status: 'COMPLETED', paymentMode: 'UDHAAR' } });
    expect(done.json.paymentStatus === 'PENDING' && Number(done.json.amountPaid) === 0, 'udhaar not pending');
    const paid = await call('PUT', `/orders/${q.json.order.id}/payment`, { token, body: { paymentStatus: 'PAID' } });
    expect(paid.status === 200 && paid.json.paymentStatus === 'PAID' && Number(paid.json.amountPaid) === 2200, `settle failed ${paid.status}`);
  });
  await check('Cancelling a quotation works; cancelling a completed order is refused', async () => {
    const q = await call('POST', '/quotations', {
      body: { customerName: 'Cancel Test', vehicleId: bajaj().id, items: [{ productId: prod('DEMO-MS-003').id, quantity: 1 }] },
    });
    const c = await call('PUT', `/orders/${q.json.order.id}/status`, { token, body: { status: 'CANCELLED' } });
    expect(c.status === 200 && c.json.status === 'CANCELLED', `cancel status ${c.status}`);
    const refused = await call('PUT', `/orders/${quote.order.id}/status`, { token, body: { status: 'CANCELLED' } });
    expect(refused.status === 409, `completed cancel status ${refused.status}`);
  });

  console.log('\nAdmin catalogue, uploads, settings and expenses');
  let createdProductId = 0;
  await check('Admin creates a product with grades and material usage', async () => {
    const r = await call('POST', '/products', {
      token,
      body: {
        sku: 'TEST-PRD-001', categoryId: 1, nameEn: 'Test Product', nameMr: 'चाचणी उत्पादन', sellingPrice: 1000,
        rawMaterialCost: 400, labourCost: 100, wastagePct: 5, vehicleIds: [bajaj().id],
        grades: [{ name: 'Std', priceMultiplier: 1, costMultiplier: 1, isDefault: true }],
        materials: [{ inventoryItemId: invBefore[0].id, quantityPerUnit: 1 }],
      },
    });
    expect(r.status === 201 && r.json.grades.length === 1, `status ${r.status} ${JSON.stringify(r.json)}`);
    createdProductId = r.json.id;
  });
  await check('Duplicate SKU is rejected with 409', async () => {
    const r = await call('POST', '/products', { token, body: { sku: 'TEST-PRD-001', categoryId: 1, nameEn: 'Dup', nameMr: 'डुप्लिकेट' } });
    expect(r.status === 409, `status ${r.status}`);
  });
  await check('Invalid body returns 400 with field details', async () => {
    const r = await call('POST', '/products', { token, body: { sku: 'x y', nameEn: 'a' } });
    expect(r.status === 400 && r.json.details, `status ${r.status}`);
  });
  await check('Product update replaces vehicle compatibility', async () => {
    const r = await call('PUT', `/products/${createdProductId}`, { token, body: { vehicleIds: [force().id], sellingPrice: 1200 } });
    expect(r.status === 200 && r.json.vehicles.length === 1 && r.json.vehicles[0].vehicleId === force().id, 'compatibility not updated');
  });
  await check('Image upload rejects non-image types', async () => {
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const r = await call('POST', '/uploads/products', { token, form });
    expect(r.status === 400, `status ${r.status}`);
  });
  await check('Image upload rejects unknown categories', async () => {
    const form = new FormData();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
    form.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
    const r = await call('POST', '/uploads/randomthing', { token, form });
    expect(r.status === 400, `status ${r.status}`);
  });
  await check('Valid PNG upload is stored and returns a public path', async () => {
    const form = new FormData();
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
    form.append('file', new Blob([png], { type: 'image/png' }), 'a.png');
    const r = await call('POST', '/uploads/products', { token, form });
    expect(r.status === 201 && /^\/uploads\/products\/.+\.png$/.test(r.json.path), `status ${r.status}`);
  });
  await check('Settings reject unknown keys', async () => {
    const r = await call('PUT', '/settings', { token, body: { hackerKey: 'x' } });
    expect(r.status === 422, `status ${r.status}`);
  });
  await check('Enabling pricesVisible shows public prices, then restores hidden', async () => {
    await call('PUT', '/settings', { token, body: { pricesVisible: 'true' } });
    const shown = await call('GET', '/products?pageSize=100');
    expect(shown.json.items.some((p: any) => p.sellingPrice !== null), 'public prices not visible');
    await call('PUT', '/settings', { token, body: { pricesVisible: 'false' } });
    const hidden = await call('GET', '/products?pageSize=100');
    expect(hidden.json.items.every((p: any) => p.sellingPrice === null), 'public prices still visible');
  });
  await check('Expense is recorded and reduces net profit', async () => {
    const r = await call('POST', '/expenses', { token, body: { category: 'Rent', amount: 1000, expenseDate: new Date().toISOString() } });
    expect(r.status === 201, `status ${r.status}`);
    const ov = await call('GET', '/analytics/overview', { token });
    expect(ov.status === 200, `analytics status ${ov.status}`);
    expect(near(ov.json.netProfit, ov.json.grossProfit - ov.json.expenses, 0.05), 'net != gross - expenses');
    expect(ov.json.expenses >= 1000, 'expense not counted');
  });
  await check('Analytics revenue and profit series return data', async () => {
    const rev = await call('GET', '/analytics/revenue?groupBy=day', { token });
    const pro = await call('GET', '/analytics/profit?groupBy=day', { token });
    const prods = await call('GET', '/analytics/products', { token });
    expect(rev.status === 200 && pro.status === 200 && prods.status === 200, 'analytics endpoint failed');
    expect(rev.json.length >= 1, 'no revenue rows');
  });
  await check('Quotation list is protected and returns recent quotations', async () => {
    const anon = await call('GET', '/quotations');
    expect(anon.status === 401, `anon status ${anon.status}`);
    const r = await call('GET', '/quotations', { token });
    expect(r.status === 200 && r.json.length >= 1, `status ${r.status}`);
  });
  await check('Admin can disable a product that has past quotations (soft delete)', async () => {
    const r = await call('DELETE', `/products/${prod('DEMO-MS-003').id}`, { token });
    expect(r.status === 200 && r.json.deactivated === true, `status ${r.status} ${JSON.stringify(r.json)}`);
    const pub = await call('GET', `/products/${prod('DEMO-MS-003').id}`);
    expect(pub.status === 404, `disabled product still public: ${pub.status}`);
  });
  await check('Unused test product is hard-deleted', async () => {
    const r = await call('DELETE', `/products/${createdProductId}`, { token });
    expect(r.status === 200 && r.json.deleted === true, `status ${r.status}`);
  });

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) console.log(' - ' + f);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Test run aborted:', (err as Error).message);
  process.exit(1);
});
