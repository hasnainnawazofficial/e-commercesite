import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import {
  extractBearerUser,
  hashPassword,
  requireAdmin,
  requireAuth,
  signToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth';
import { db, initDatabase } from './db';

function getSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM store_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

function safeParseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface RawProductRow {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  is_new_arrival: number;
  is_best_seller: number;
  is_featured: number;
  price: number;
  discount_price: number | null;
  description: string;
  colors_json: string;
  styles_json: string;
  specs_json: string;
  stock: number;
  image_url: string;
  gallery_json: string;
  popularity: number;
  created_at: string;
  avg_rating?: number;
  review_count?: number;
}

function formatProduct(row: RawProductRow) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    isNewArrival: Boolean(row.is_new_arrival),
    isBestSeller: Boolean(row.is_best_seller),
    isFeatured: Boolean(row.is_featured),
    price: row.price,
    discountPrice: row.discount_price,
    description: row.description,
    colors: safeParseJson<Array<{ name: string; hex: string }>>(row.colors_json, []),
    styles: safeParseJson<string[]>(row.styles_json, []),
    specs: safeParseJson<Record<string, string>>(row.specs_json, {}),
    stock: row.stock,
    imageUrl: row.image_url,
    gallery: safeParseJson<string[]>(row.gallery_json, [row.image_url]),
    popularity: row.popularity,
    avgRating: row.avg_rating ? Number(row.avg_rating.toFixed(1)) : 5.0,
    reviewCount: row.review_count || 0,
    createdAt: row.created_at,
  };
}

function sanitizeImageUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('svg:') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }
  return '/src/assets/images/watch_chronograph_gold_1796303827110.jpg';
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `${base || 'timepiece'}-${crypto.randomBytes(2).toString('hex')}`;
}

export function createApiApp() {
  initDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));
  app.use(extractBearerUser);

  const serveUploadedImage = (req: express.Request, res: express.Response) => {
    const rawName = String(req.params.filename || '');
    if (!/^watch-[a-f0-9-]+\.(jpg|png|webp)$/i.test(rawName)) {
      res.status(400).json({ error: 'Invalid image filename' });
      return;
    }
    const row = db
      .prepare('SELECT mime_type, data FROM uploaded_images WHERE filename = ?')
      .get(rawName) as { mime_type: string; data: Buffer } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(row.data);
  };

  app.get('/uploads/:filename', serveUploadedImage);
  app.get('/api/uploads/:filename', serveUploadedImage);

  // Health & Public Store Config
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'veron-geneve', runtime: process.env.VERCEL ? 'vercel' : 'node' });
  });

  app.get('/api/store-config', (_req, res) => {
    const s = getSettingsMap();
    res.json({
      shippingFee: Number(s.shipping_fee || 35),
      freeShippingThreshold: Number(s.free_shipping_threshold || 1500),
      promoCode: s.promo_code || 'VERON10',
      promoDiscountPercent: Number(s.promo_discount_percent || 10),
      whatsappNumber: s.whatsapp_number || '+41225550199',
    });
  });

  // Products Catalog & Details
  app.get('/api/products', (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';

    const clauses: string[] = [];
    const params: unknown[] = [];

    if (search) {
      clauses.push(
        '(LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.category) LIKE ?)'
      );
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    if (category && category !== 'All') {
      if (category === 'New Arrivals') {
        clauses.push('p.is_new_arrival = 1');
      } else if (category === 'Best Sellers') {
        clauses.push('p.is_best_seller = 1');
      } else {
        clauses.push('p.category = ?');
        params.push(category);
      }
    }

    if (!Number.isNaN(minPrice) && minPrice > 0) {
      clauses.push('COALESCE(p.discount_price, p.price) >= ?');
      params.push(minPrice);
    }
    if (!Number.isNaN(maxPrice) && maxPrice > 0) {
      clauses.push('COALESCE(p.discount_price, p.price) <= ?');
      params.push(maxPrice);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    let orderSql = 'ORDER BY p.popularity DESC, p.id ASC';
    if (sort === 'price_asc') orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) ASC';
    else if (sort === 'price_desc') orderSql = 'ORDER BY COALESCE(p.discount_price, p.price) DESC';
    else if (sort === 'newest') orderSql = 'ORDER BY p.is_new_arrival DESC, p.id DESC';

    const sql = `
      SELECT p.*,
        COALESCE(AVG(r.rating), 5.0) as avg_rating,
        COUNT(r.id) as review_count
      FROM products p
      LEFT JOIN reviews r ON r.product_id = p.id
      ${whereSql}
      GROUP BY p.id
      ${orderSql}
    `;

    const rows = db.prepare(sql).all(...params) as RawProductRow[];
    res.json({ products: rows.map(formatProduct) });
  });

  app.get('/api/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }

    const row = db
      .prepare(
        `SELECT p.*, COALESCE(AVG(r.rating), 5.0) as avg_rating, COUNT(r.id) as review_count
         FROM products p LEFT JOIN reviews r ON r.product_id = p.id
         WHERE p.id = ? GROUP BY p.id`
      )
      .get(id) as RawProductRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Watch not found' });
      return;
    }

    const reviews = db
      .prepare(
        'SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM reviews WHERE product_id = ? ORDER BY id DESC'
      )
      .all(id);

    res.json({
      product: formatProduct(row),
      reviews,
    });
  });

  app.post('/api/products/:id/reviews', (req: AuthenticatedRequest, res) => {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }

    const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const authorName =
      typeof req.body?.authorName === 'string' && req.body.authorName.trim()
        ? req.body.authorName.trim().slice(0, 80)
        : req.user?.name || '';
    const rating = Number(req.body?.rating);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 800) : '';

    if (!authorName || !title || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Please provide your name, rating (1-5), headline, and review text.' });
      return;
    }

    let verified = 0;
    if (req.user) {
      const hasBought = db
        .prepare(
          `SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.id
           WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'Cancelled' LIMIT 1`
        )
        .get(req.user.sub, productId);
      if (hasBought) verified = 1;
    }

    const info = db
      .prepare(
        'INSERT INTO reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase) VALUES (?, ?, ?, ?, ?, ?, ?)'
      )
      .run(productId, req.user?.sub || null, authorName, rating, title, comment, verified);

    const created = db
      .prepare('SELECT id, author_name, rating, title, comment, verified_purchase, created_at FROM reviews WHERE id = ?')
      .get(info.lastInsertRowid);

    res.status(201).json({ review: created });
  });

  // Customer Auth & Account
  app.post('/api/auth/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 140) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid full name and email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const info = db
      .prepare('INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)')
      .run(name, email, phone, passwordHash, 'customer');

    const userId = Number(info.lastInsertRowid);
    const token = signToken({ sub: userId, email, name, role: 'customer' });

    res.status(201).json({
      token,
      user: { id: userId, name, email, phone, address: '', city: '', postalCode: '', role: 'customer' },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT id, name, email, phone, address, city, postal_code, password_hash, role FROM users WHERE email = ?')
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          phone: string;
          address: string;
          city: string;
          postal_code: string;
          password_hash: string;
          role: 'customer' | 'admin';
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ sub: user.id, email: user.email, name: user.name, role: user.role });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        postalCode: user.postal_code,
        role: user.role,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    if (req.user?.sub === 0 && req.user.role === 'admin') {
      res.json({
        user: {
          id: 0,
          name: req.user.name,
          email: req.user.email,
          phone: '',
          address: '',
          city: '',
          postalCode: '',
          role: 'admin',
        },
      });
      return;
    }

    const user = db
      .prepare('SELECT id, name, email, phone, address, city, postal_code, role FROM users WHERE id = ?')
      .get(req.user!.sub) as
      | {
          id: number;
          name: string;
          email: string;
          phone: string;
          address: string;
          city: string;
          postal_code: string;
          role: 'customer' | 'admin';
        }
      | undefined;

    if (!user) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        address: user.address,
        city: user.city,
        postalCode: user.postal_code,
        role: user.role,
      },
    });
  });

  app.put('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim().slice(0, 40) : '';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim().slice(0, 240) : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 80) : '';
    const postalCode = typeof req.body?.postalCode === 'string' ? req.body.postalCode.trim().slice(0, 30) : '';

    if (!name) {
      res.status(400).json({ error: 'Name is required.' });
      return;
    }

    db.prepare('UPDATE users SET name = ?, phone = ?, address = ?, city = ?, postal_code = ? WHERE id = ?').run(
      name,
      phone,
      address,
      city,
      postalCode,
      req.user!.sub
    );

    res.json({
      user: {
        id: req.user!.sub,
        name,
        email: req.user!.email,
        phone,
        address,
        city,
        postalCode,
        role: req.user!.role,
      },
    });
  });

  // Wishlist
  app.get('/api/wishlist', requireAuth, (req: AuthenticatedRequest, res) => {
    const rows = db
      .prepare('SELECT product_id FROM wishlist WHERE user_id = ?')
      .all(req.user!.sub) as Array<{ product_id: number }>;
    res.json({ productIds: rows.map((r) => r.product_id) });
  });

  app.post('/api/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }
    const exists = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
    if (!exists) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user!.sub, productId);
    res.json({ saved: true });
  });

  app.delete('/api/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
    const productId = Number(req.params.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }
    db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user!.sub, productId);
    res.json({ saved: false });
  });

  // Promo Validation & Payment Gateway Intent Stub
  app.post('/api/promo/validate', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const settings = getSettingsMap();
    const activeCode = (settings.promo_code || '').toUpperCase();
    const discountPercent = Number(settings.promo_discount_percent || 0);

    if (!code || !activeCode || code !== activeCode || discountPercent <= 0) {
      res.status(400).json({ valid: false, error: 'Promo code is invalid or expired.' });
      return;
    }

    res.json({ valid: true, code: activeCode, discountPercent });
  });

  app.post('/api/payments/create-intent', (req, res) => {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Invalid payment amount' });
      return;
    }
    const intentRef = `PI-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
    res.json({
      provider: 'gateway-ready',
      intentReference: intentRef,
      currency: 'USD',
      amount,
      status: 'authorized_ready',
    });
  });

  // Orders & Checkout
  app.post('/api/orders', (req: AuthenticatedRequest, res) => {
    const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 120) : '';
    const customerPhone = typeof req.body?.customerPhone === 'string' ? req.body.customerPhone.trim().slice(0, 40) : '';
    const customerEmail =
      typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().toLowerCase().slice(0, 140) : '';
    const deliveryAddress =
      typeof req.body?.deliveryAddress === 'string' ? req.body.deliveryAddress.trim().slice(0, 260) : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 80) : '';
    const postalCode = typeof req.body?.postalCode === 'string' ? req.body.postalCode.trim().slice(0, 30) : '';
    const paymentMethod = req.body?.paymentMethod === 'card_intent' ? 'card_intent' : 'cod';
    const promoCode = typeof req.body?.promoCode === 'string' ? req.body.promoCode.trim().toUpperCase() : '';
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 400) : '';
    const paymentReference =
      typeof req.body?.paymentReference === 'string' ? req.body.paymentReference.trim().slice(0, 80) : '';
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName || !customerPhone || !customerEmail || !deliveryAddress) {
      res.status(400).json({ error: 'Name, phone, email, and delivery address are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (items.length === 0) {
      res.status(400).json({ error: 'Your shopping bag is empty.' });
      return;
    }

    const settings = getSettingsMap();
    const baseShippingFee = Number(settings.shipping_fee || 35);
    const freeThreshold = Number(settings.free_shipping_threshold || 1500);
    const activePromo = (settings.promo_code || '').toUpperCase();
    const promoPercent = Number(settings.promo_discount_percent || 0);

    try {
      const createdOrder = db.transaction(() => {
        let subtotal = 0;
        const verifiedItems: Array<{
          productId: number;
          name: string;
          imageUrl: string;
          selectedColor: string;
          selectedStyle: string;
          quantity: number;
          unitPrice: number;
        }> = [];

        for (const rawItem of items) {
          const productId = Number(rawItem?.productId);
          const quantity = Number(rawItem?.quantity);
          if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            throw new Error('Invalid order item quantity.');
          }

          const product = db
            .prepare('SELECT id, name, price, discount_price, stock, image_url FROM products WHERE id = ?')
            .get(productId) as
            | {
                id: number;
                name: string;
                price: number;
                discount_price: number | null;
                stock: number;
                image_url: string;
              }
            | undefined;

          if (!product) {
            throw new Error(`Watch #${productId} is no longer available.`);
          }
          if (product.stock < quantity) {
            throw new Error(`Insufficient stock for ${product.name} (${product.stock} remaining).`);
          }

          const unitPrice = product.discount_price !== null ? product.discount_price : product.price;
          subtotal += unitPrice * quantity;

          db.prepare('UPDATE products SET stock = stock - ?, popularity = popularity + ? WHERE id = ?').run(
            quantity,
            quantity,
            product.id
          );

          verifiedItems.push({
            productId: product.id,
            name: product.name,
            imageUrl: product.image_url,
            selectedColor:
              typeof rawItem?.selectedColor === 'string' ? rawItem.selectedColor.slice(0, 60) : 'Standard',
            selectedStyle:
              typeof rawItem?.selectedStyle === 'string' ? rawItem.selectedStyle.slice(0, 60) : 'Standard',
            quantity,
            unitPrice,
          });
        }

        let appliedPromo = '';
        let discountTotal = 0;
        if (promoCode && activePromo && promoCode === activePromo && promoPercent > 0) {
          appliedPromo = activePromo;
          discountTotal = Math.round(subtotal * (promoPercent / 100));
        }

        const afterDiscount = Math.max(0, subtotal - discountTotal);
        const shippingFee = afterDiscount >= freeThreshold ? 0 : baseShippingFee;
        const totalAmount = afterDiscount + shippingFee;
        const orderNumber = `VG-${1040 + Math.floor(Math.random() * 8900)}`;

        const initialStatus = paymentMethod === 'card_intent' ? 'Confirmed' : 'Pending';
        const paymentStatus = paymentMethod === 'card_intent' ? 'paid' : 'pending';

        const orderInfo = db
          .prepare(
            `INSERT INTO orders (
              order_number, user_id, customer_name, customer_phone, customer_email,
              delivery_address, city, postal_code, payment_method, payment_status,
              payment_reference, status, promo_code, subtotal, discount_total, shipping_fee,
              total_amount, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            req.user && req.user.sub > 0 ? req.user.sub : null,
            customerName,
            customerPhone,
            customerEmail,
            deliveryAddress,
            city,
            postalCode,
            paymentMethod,
            paymentStatus,
            paymentReference,
            initialStatus,
            appliedPromo,
            subtotal,
            discountTotal,
            shippingFee,
            totalAmount,
            notes
          );

        const orderId = Number(orderInfo.lastInsertRowid);
        const insertItem = db.prepare(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_image, selected_color, selected_style, quantity, unit_price
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );

        for (const item of verifiedItems) {
          insertItem.run(
            orderId,
            item.productId,
            item.name,
            item.imageUrl,
            item.selectedColor,
            item.selectedStyle,
            item.quantity,
            item.unitPrice
          );
        }

        return {
          id: orderId,
          orderNumber,
          customerName,
          customerEmail,
          customerPhone,
          deliveryAddress,
          city,
          postalCode,
          paymentMethod,
          paymentStatus,
          status: initialStatus,
          promoCode: appliedPromo,
          subtotal,
          discountTotal,
          shippingFee,
          totalAmount,
          items: verifiedItems,
          createdAt: new Date().toISOString(),
        };
      })();

      res.status(201).json({ order: createdOrder });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order' });
    }
  });

  app.get('/api/orders/my', requireAuth, (req: AuthenticatedRequest, res) => {
    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = ? ORDER BY id DESC')
      .all(req.user!.sub, req.user!.email.toLowerCase()) as Array<Record<string, unknown>>;

    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    const enriched = orders.map((order) => ({
      ...order,
      items: getItems.all(order.id),
    }));

    res.json({ orders: enriched });
  });

  app.get('/api/orders/track', (req, res) => {
    const orderNumber =
      typeof req.query.orderNumber === 'string' ? req.query.orderNumber.trim().toUpperCase() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

    if (!orderNumber || !email) {
      res.status(400).json({ error: 'Order number and email address are required.' });
      return;
    }

    const order = db
      .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ? AND LOWER(customer_email) = ?')
      .get(orderNumber, email) as Record<string, unknown> | undefined;

    if (!order) {
      res.status(404).json({ error: 'No matching order found for that order number and email.' });
      return;
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    res.json({ order: { ...order, items } });
  });

  // Newsletter
  app.post('/api/newsletter', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 140) : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)').run(email);
    res.status(201).json({ subscribed: true, message: 'Welcome to the Véron Genève Private Journal.' });
  });

  // Admin Auth & First-Run Setup
  app.get('/api/admin/bootstrap-status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const settings = getSettingsMap();
    const hasClaimed = Boolean(settings.admin_hash);
    const hasAdminUser = Boolean(db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get());
    res.json({
      needsSetup: !envConfigured && !hasClaimed && !hasAdminUser,
      envConfigured,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const settings = getSettingsMap();
    const hasAdminUser = Boolean(db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").get());

    if (envConfigured || settings.admin_hash || hasAdminUser) {
      res.status(403).json({ error: 'Administrator access has already been configured.' });
      return;
    }

    const name =
      typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name.trim().slice(0, 80) : 'Store Director';
    const email =
      typeof req.body?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email.trim())
        ? req.body.email.trim().toLowerCase()
        : 'director@veron-geneve.com';
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Choose an admin password of at least 8 characters.' });
      return;
    }

    const hash = hashPassword(passcode);
    const claimed = db.transaction(() => {
      const existing = db.prepare('SELECT value FROM store_settings WHERE key = ?').get('admin_hash');
      if (existing) {
        throw new Error('Administrator access already claimed.');
      }
      db.prepare('INSERT INTO store_settings (key, value) VALUES (?, ?)').run('admin_hash', hash);
      db.prepare('INSERT INTO store_settings (key, value) VALUES (?, ?)').run('admin_email', email);

      const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
      if (existingUser) {
        db.prepare("UPDATE users SET role = 'admin', password_hash = ?, name = ? WHERE id = ?").run(
          hash,
          name,
          existingUser.id
        );
        return existingUser.id;
      } else {
        const info = db
          .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
          .run(name, email, hash);
        return Number(info.lastInsertRowid);
      }
    })();

    const token = signToken({ sub: claimed, email, name, role: 'admin' });
    res.status(201).json({
      token,
      user: { id: claimed, name, email, phone: '', address: '', city: '', postalCode: '', role: 'admin' },
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

    if (!passcode) {
      res.status(400).json({ error: 'Admin passcode or password is required.' });
      return;
    }

    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      const inputBuf = Buffer.from(passcode);
      const envBuf = Buffer.from(envPass);
      if (inputBuf.length === envBuf.length && crypto.timingSafeEqual(inputBuf, envBuf)) {
        const token = signToken({
          sub: 0,
          email: email || 'admin@veron-geneve.com',
          name: 'Store Director',
          role: 'admin',
        });
        res.json({
          token,
          user: {
            id: 0,
            name: 'Store Director',
            email: email || 'admin@veron-geneve.com',
            phone: '',
            address: '',
            city: '',
            postalCode: '',
            role: 'admin',
          },
        });
        return;
      }
      res.status(401).json({ error: 'Invalid administrator passcode.' });
      return;
    }

    const settings = getSettingsMap();
    if (settings.admin_hash && verifyPassword(passcode, settings.admin_hash)) {
      const adminEmail = settings.admin_email || 'director@veron-geneve.com';
      const user = db.prepare('SELECT id, name, email FROM users WHERE email = ?').get(adminEmail) as
        | { id: number; name: string; email: string }
        | undefined;
      const sub = user?.id || 0;
      const name = user?.name || 'Store Director';
      const token = signToken({ sub, email: adminEmail, name, role: 'admin' });
      res.json({
        token,
        user: { id: sub, name, email: adminEmail, phone: '', address: '', city: '', postalCode: '', role: 'admin' },
      });
      return;
    }

    if (email) {
      const adminUser = db
        .prepare("SELECT id, name, email, password_hash FROM users WHERE email = ? AND role = 'admin'")
        .get(email) as { id: number; name: string; email: string; password_hash: string } | undefined;
      if (adminUser && verifyPassword(passcode, adminUser.password_hash)) {
        const token = signToken({ sub: adminUser.id, email: adminUser.email, name: adminUser.name, role: 'admin' });
        res.json({
          token,
          user: {
            id: adminUser.id,
            name: adminUser.name,
            email: adminUser.email,
            phone: '',
            address: '',
            city: '',
            postalCode: '',
            role: 'admin',
          },
        });
        return;
      }
    }

    res.status(401).json({ error: 'Invalid administrator credentials.' });
  });

  // Admin Dashboard Protected APIs
  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    const revenueRow = db
      .prepare("SELECT COALESCE(SUM(total_amount), 0) as revenue, COUNT(*) as orderCount FROM orders WHERE status != 'Cancelled'")
      .get() as { revenue: number; orderCount: number };

    const allOrdersCount = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
    const productsCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
    const lowStockCount = (db.prepare('SELECT COUNT(*) as c FROM products WHERE stock <= 5').get() as { c: number }).c;
    const customersCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'customer'").get() as { c: number }).c;
    const subscribersCount = (db.prepare('SELECT COUNT(*) as c FROM newsletter_subscribers').get() as { c: number }).c;

    const statusBreakdown = db
      .prepare('SELECT status, COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total FROM orders GROUP BY status')
      .all();

    const categoryPerformance = db
      .prepare(
        `SELECT p.category, COUNT(oi.id) as unitsSold, COALESCE(SUM(oi.unit_price * oi.quantity), 0) as revenue
         FROM products p LEFT JOIN order_items oi ON oi.product_id = p.id
         GROUP BY p.category ORDER BY revenue DESC`
      )
      .all();

    res.json({
      totalRevenue: revenueRow.revenue,
      activeOrderCount: revenueRow.orderCount,
      totalOrders: allOrdersCount,
      totalProducts: productsCount,
      lowStockCount,
      totalCustomers: customersCount,
      subscribersCount,
      statusBreakdown,
      categoryPerformance,
    });
  });

  app.get('/api/admin/products', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT p.*, COALESCE(AVG(r.rating), 5.0) as avg_rating, COUNT(r.id) as review_count
         FROM products p LEFT JOIN reviews r ON r.product_id = p.id
         GROUP BY p.id ORDER BY p.id DESC`
      )
      .all() as RawProductRow[];
    res.json({ products: rows.map(formatProduct) });
  });

  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase() : '';
    const dataBase64 = typeof req.body?.dataBase64 === 'string' ? req.body.dataBase64 : '';

    const extMap: Record<string, { ext: string; normalizedMime: string }> = {
      'image/jpeg': { ext: '.jpg', normalizedMime: 'image/jpeg' },
      'image/jpg': { ext: '.jpg', normalizedMime: 'image/jpeg' },
      'image/png': { ext: '.png', normalizedMime: 'image/png' },
      'image/webp': { ext: '.webp', normalizedMime: 'image/webp' },
    };

    const meta = extMap[mimeType];
    if (!meta || !dataBase64) {
      res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
      return;
    }

    const cleanBase64 = dataBase64.replace(/^data:image\/[a-z+]+;base64,/i, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 3 MB for cloud deployment compatibility.' });
      return;
    }

    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      res.status(400).json({ error: 'Uploaded file failed image format verification.' });
      return;
    }

    const filename = `watch-${crypto.randomUUID()}${meta.ext}`;
    db.prepare('INSERT INTO uploaded_images (filename, mime_type, data) VALUES (?, ?, ?)').run(
      filename,
      meta.normalizedMime,
      buffer
    );

    res.status(201).json({ url: `/api/uploads/${filename}` });
  });

  app.post('/api/admin/products', requireAdmin, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const brand =
      typeof req.body?.brand === 'string' && req.body.brand.trim()
        ? req.body.brand.trim().slice(0, 80)
        : 'Véron Genève';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : 'Luxury Watches';
    const price = Number(req.body?.price);
    const discountPrice =
      req.body?.discountPrice !== null && req.body?.discountPrice !== '' && req.body?.discountPrice !== undefined
        ? Number(req.body.discountPrice)
        : null;
    const stock = Number(req.body?.stock);
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 2000) : '';
    const imageUrl = sanitizeImageUrl(typeof req.body?.imageUrl === 'string' ? req.body.imageUrl : '');
    const isNewArrival = req.body?.isNewArrival ? 1 : 0;
    const isBestSeller = req.body?.isBestSeller ? 1 : 0;
    const isFeatured = req.body?.isFeatured ? 1 : 0;

    if (!name || !description || !Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
      res.status(400).json({ error: 'Valid name, description, price, and stock are required.' });
      return;
    }
    if (discountPrice !== null && (!Number.isFinite(discountPrice) || discountPrice <= 0 || discountPrice >= price)) {
      res.status(400).json({ error: 'Discount price must be positive and lower than the regular price.' });
      return;
    }

    const colors =
      Array.isArray(req.body?.colors) && req.body.colors.length > 0
        ? req.body.colors
        : [{ name: 'Obsidian Gold', hex: '#C8A253' }];
    const styles =
      Array.isArray(req.body?.styles) && req.body.styles.length > 0
        ? req.body.styles
        : ['Hand-Stitched Leather'];
    const specs =
      req.body?.specs && typeof req.body.specs === 'object'
        ? req.body.specs
        : { Movement: 'Swiss Automatic', 'Water Resistance': '50 m' };

    const info = db
      .prepare(
        `INSERT INTO products (
          slug, name, brand, category, is_new_arrival, is_best_seller, is_featured,
          price, discount_price, description, colors_json, styles_json, specs_json,
          stock, image_url, gallery_json, popularity
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        slugify(name),
        name,
        brand,
        category,
        isNewArrival,
        isBestSeller,
        isFeatured,
        price,
        discountPrice,
        description,
        JSON.stringify(colors),
        JSON.stringify(styles),
        JSON.stringify(specs),
        stock,
        imageUrl,
        JSON.stringify([imageUrl]),
        80
      );

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid) as RawProductRow;
    res.status(201).json({ product: formatProduct(created) });
  });

  app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as RawProductRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim().slice(0, 120)
        : existing.name;
    const brand =
      typeof req.body?.brand === 'string' && req.body.brand.trim()
        ? req.body.brand.trim().slice(0, 80)
        : existing.brand;
    const category =
      typeof req.body?.category === 'string' && req.body.category.trim()
        ? req.body.category.trim()
        : existing.category;
    const price = req.body?.price !== undefined ? Number(req.body.price) : existing.price;
    const discountPrice =
      req.body?.discountPrice === null || req.body?.discountPrice === ''
        ? null
        : req.body?.discountPrice !== undefined
          ? Number(req.body.discountPrice)
          : existing.discount_price;
    const stock = req.body?.stock !== undefined ? Number(req.body.stock) : existing.stock;
    const description =
      typeof req.body?.description === 'string' && req.body.description.trim()
        ? req.body.description.trim().slice(0, 2000)
        : existing.description;
    const imageUrl =
      typeof req.body?.imageUrl === 'string' && req.body.imageUrl.trim()
        ? sanitizeImageUrl(req.body.imageUrl)
        : existing.image_url;
    const isNewArrival = req.body?.isNewArrival !== undefined ? (req.body.isNewArrival ? 1 : 0) : existing.is_new_arrival;
    const isBestSeller = req.body?.isBestSeller !== undefined ? (req.body.isBestSeller ? 1 : 0) : existing.is_best_seller;
    const isFeatured = req.body?.isFeatured !== undefined ? (req.body.isFeatured ? 1 : 0) : existing.is_featured;

    if (!Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
      res.status(400).json({ error: 'Invalid price or stock value.' });
      return;
    }
    if (discountPrice !== null && (!Number.isFinite(discountPrice) || discountPrice <= 0 || discountPrice >= price)) {
      res.status(400).json({ error: 'Discount price must be lower than regular price.' });
      return;
    }

    const colorsJson = Array.isArray(req.body?.colors) ? JSON.stringify(req.body.colors) : existing.colors_json;
    const stylesJson = Array.isArray(req.body?.styles) ? JSON.stringify(req.body.styles) : existing.styles_json;
    const specsJson = req.body?.specs && typeof req.body.specs === 'object' ? JSON.stringify(req.body.specs) : existing.specs_json;

    db.prepare(
      `UPDATE products SET
        name = ?, brand = ?, category = ?, is_new_arrival = ?, is_best_seller = ?, is_featured = ?,
        price = ?, discount_price = ?, description = ?, colors_json = ?, styles_json = ?, specs_json = ?,
        stock = ?, image_url = ?
       WHERE id = ?`
    ).run(
      name,
      brand,
      category,
      isNewArrival,
      isBestSeller,
      isFeatured,
      price,
      discountPrice,
      description,
      colorsJson,
      stylesJson,
      specsJson,
      stock,
      imageUrl,
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as RawProductRow;
    res.json({ product: formatProduct(updated) });
  });

  app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID' });
      return;
    }
    const info = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ deleted: true });
  });

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
    res.json({
      orders: orders.map((o) => ({
        ...o,
        items: getItems.all(o.id),
      })),
    });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const allowedStatuses = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
    const allowedPayment = ['pending', 'paid', 'refunded'];

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
      | { id: number; status: string; payment_status: string }
      | undefined;
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const nextStatus =
      typeof req.body?.status === 'string' && allowedStatuses.includes(req.body.status)
        ? req.body.status
        : order.status;
    const nextPaymentStatus =
      typeof req.body?.paymentStatus === 'string' && allowedPayment.includes(req.body.paymentStatus)
        ? req.body.paymentStatus
        : nextStatus === 'Delivered' && order.payment_status === 'pending'
          ? 'paid'
          : order.payment_status;

    db.transaction(() => {
      if (order.status !== 'Cancelled' && nextStatus === 'Cancelled') {
        const items = db
          .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
          .all(id) as Array<{ product_id: number | null; quantity: number }>;
        for (const item of items) {
          if (item.product_id) {
            db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.quantity, item.product_id);
          }
        }
      }

      db.prepare("UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextStatus,
        nextPaymentStatus,
        id
      );
    })();

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
    res.json({ order: { ...updated, items } });
  });

  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    const customers = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.city, u.created_at,
          COUNT(o.id) as order_count,
          COALESCE(SUM(CASE WHEN o.status != 'Cancelled' THEN o.total_amount ELSE 0 END), 0) as total_spent
         FROM users u
         LEFT JOIN orders o ON (o.user_id = u.id OR LOWER(o.customer_email) = LOWER(u.email))
         WHERE u.role = 'customer'
         GROUP BY u.id
         ORDER BY u.id DESC`
      )
      .all();

    res.json({ customers });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const shippingFee = Number(req.body?.shippingFee);
    const freeShippingThreshold = Number(req.body?.freeShippingThreshold);
    const promoCode =
      typeof req.body?.promoCode === 'string' ? req.body.promoCode.trim().toUpperCase().slice(0, 24) : '';
    const promoDiscountPercent = Number(req.body?.promoDiscountPercent);
    const whatsappNumber =
      typeof req.body?.whatsappNumber === 'string' ? req.body.whatsappNumber.trim().slice(0, 30) : '';

    if (
      !Number.isFinite(shippingFee) ||
      shippingFee < 0 ||
      !Number.isFinite(freeShippingThreshold) ||
      freeShippingThreshold < 0 ||
      !Number.isFinite(promoDiscountPercent) ||
      promoDiscountPercent < 0 ||
      promoDiscountPercent > 80
    ) {
      res.status(400).json({ error: 'Please provide valid numeric shipping and discount values.' });
      return;
    }

    const upsert = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
    upsert.run('shipping_fee', String(shippingFee));
    upsert.run('free_shipping_threshold', String(freeShippingThreshold));
    upsert.run('promo_code', promoCode || 'VERON10');
    upsert.run('promo_discount_percent', String(promoDiscountPercent));
    if (whatsappNumber) {
      upsert.run('whatsapp_number', whatsappNumber);
    }

    res.json({
      shippingFee,
      freeShippingThreshold,
      promoCode: promoCode || 'VERON10',
      promoDiscountPercent,
      whatsappNumber: whatsappNumber || getSettingsMap().whatsapp_number,
    });
  });

  return app;
}
