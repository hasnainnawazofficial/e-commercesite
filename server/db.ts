import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const isVercel = Boolean(process.env.VERCEL);
const dataDir = isVercel ? '/tmp/veron-data' : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'veron.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

let initialized = false;

export function initDatabase() {
  if (initialized) return;
  initialized = true;
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT 'Véron Genève',
      category TEXT NOT NULL,
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      price REAL NOT NULL,
      discount_price REAL,
      description TEXT NOT NULL,
      colors_json TEXT NOT NULL DEFAULT '[]',
      styles_json TEXT NOT NULL DEFAULT '[]',
      specs_json TEXT NOT NULL DEFAULT '{}',
      stock INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      popularity INTEGER NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      postal_code TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL CHECK(payment_method IN ('cod', 'card_intent')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'refunded')),
      payment_reference TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled')),
      promo_code TEXT NOT NULL DEFAULT '',
      subtotal REAL NOT NULL,
      discount_total REAL NOT NULL DEFAULT 0,
      shipping_fee REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL,
      selected_color TEXT NOT NULL DEFAULT '',
      selected_style TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_images (
      filename TEXT PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const defaultSettings: Record<string, string> = {
    shipping_fee: '35',
    free_shipping_threshold: '1500',
    promo_code: 'VERON10',
    promo_discount_percent: '10',
    whatsapp_number: process.env.WHATSAPP_NUMBER || '+41225550199',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (productCount.count === 0) {
    seedInitialCatalog();
  }
}

function seedInitialCatalog() {
  const products = [
    {
      slug: 'souverain-tourbillon-obsidian',
      name: 'Souverain Tourbillon Skeleton',
      brand: 'Véron Genève',
      category: "Luxury Watches",
      is_new_arrival: 1,
      is_best_seller: 1,
      is_featured: 1,
      price: 12800,
      discount_price: 11450,
      description:
        'An architectural open-worked caliber framed in hand-brushed 18k rose gold and DLC obsidian titanium. Every bridge is chamfered by hand in our Geneva atelier for uninterrupted light play across the flying tourbillon cage.',
      colors_json: JSON.stringify([
        { name: 'Rose Gold / Obsidian', hex: '#C8A253' },
        { name: 'Brushed Platinum / Slate', hex: '#A1A1AA' },
      ]),
      styles_json: JSON.stringify(['Hand-Stitched Alligator', 'Integrated Titanium Bracelet']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-09 Manual Flying Tourbillon',
        'Case Diameter': '41 mm · 9.8 mm Slim',
        'Water Resistance': '50 m / 5 ATM',
        Crystal: 'Box-Domed Anti-Reflective Sapphire',
        Strap: 'Matte Black Mississippiensis Alligator',
        'Power Reserve': '72 Hours Twin-Barrel',
      }),
      stock: 7,
      image_url: '/src/assets/images/hero_luxury_watch_1796303827239.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/hero_luxury_watch_1796303827239.jpg',
        '/src/assets/images/watch_chronograph_gold_1796303827110.jpg',
      ]),
      popularity: 99,
    },
    {
      slug: 'chronographe-royal-18k',
      name: 'Chronographe Royal 18K',
      brand: 'Véron Genève',
      category: "Men's Watches",
      is_new_arrival: 0,
      is_best_seller: 1,
      is_featured: 1,
      price: 6400,
      discount_price: 5750,
      description:
        'Precision column-wheel chronograph crafted in solid 18k champagne gold with a deep anthracite dial and recessed tricompax sub-registers. Engineered for balanced wrist ergonomics from boardroom to grand touring.',
      colors_json: JSON.stringify([
        { name: 'Champagne Gold / Charcoal', hex: '#C8A253' },
        { name: 'Steel / Midnight Black', hex: '#27272A' },
      ]),
      styles_json: JSON.stringify(['Black Alligator Strap', 'Espresso Calfskin Strap']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-41 Automatic Column-Wheel',
        'Case Diameter': '40.5 mm',
        'Water Resistance': '100 m / 10 ATM',
        Crystal: 'Sapphire Front & Exhibition Caseback',
        Strap: 'Hand-Stitched Alligator with Gold Pin Buckle',
        'Power Reserve': '65 Hours',
      }),
      stock: 14,
      image_url: '/src/assets/images/watch_chronograph_gold_1796303827110.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/watch_chronograph_gold_1796303827110.jpg',
        '/src/assets/images/hero_luxury_watch_1796303827239.jpg',
      ]),
      popularity: 96,
    },
    {
      slug: 'lumiere-nacre-milanese',
      name: 'Lumière Nacre Ultra-Thin',
      brand: 'Véron Genève',
      category: "Women's Watches",
      is_new_arrival: 1,
      is_best_seller: 1,
      is_featured: 1,
      price: 3850,
      discount_price: 3490,
      description:
        'Delicate proportions meet enduring radiance. A luminous Tahitian mother-of-pearl dial rests within a 6.4 mm 18k yellow gold case, paired with a fluid woven Milanese mesh bracelet that drapes effortlessly like silk.',
      colors_json: JSON.stringify([
        { name: 'Champagne Gold / Ivory Pearl', hex: '#D4AF37' },
        { name: 'Rose Gold / Blush Pearl', hex: '#D4A392' },
      ]),
      styles_json: JSON.stringify(['Milanese Gold Mesh', 'Ivory Satin Leather']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-18 High-Precision Swiss Quartz / Mechanical Option',
        'Case Diameter': '34 mm · 6.4 mm Ultra-Thin',
        'Water Resistance': '30 m / 3 ATM',
        Crystal: 'Scratch-Resistant Sapphire',
        Strap: 'Woven 18K Gold-Plated Milanese Mesh',
        'Power Reserve': '48 Months / 42 Hours Auto',
      }),
      stock: 19,
      image_url: '/src/assets/images/watch_womens_champagne_1796303828601.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/watch_womens_champagne_1796303828601.jpg',
        '/src/assets/images/watch_casual_minimalist_1796303828580.jpg',
      ]),
      popularity: 94,
    },
    {
      slug: 'aquaticus-abyss-300m',
      name: 'Aquaticus Abyss 300M',
      brand: 'Véron Genève',
      category: 'Sports Watches',
      is_new_arrival: 0,
      is_best_seller: 1,
      is_featured: 1,
      price: 3200,
      discount_price: null,
      description:
        'Purpose-built maritime instrument rated to 300 meters. Features a 120-click unidirectional ceramic bezel, Super-LumiNova BGW9 indices, screw-down crown guards, and brushed 904L marine-grade stainless steel.',
      colors_json: JSON.stringify([
        { name: 'Obsidian Ceramic / Steel', hex: '#18181B' },
        { name: 'Abyssal Navy / Steel', hex: '#1E3A5F' },
      ]),
      styles_json: JSON.stringify(['904L Steel Bracelet', 'FKM Dive Rubber Strap']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-32 COSC Certified Automatic',
        'Case Diameter': '42 mm',
        'Water Resistance': '300 m / 30 ATM',
        Crystal: '3.2 mm Thick Domed Sapphire',
        Strap: 'Brushed 904L Steel with Micro-Adjust Clasp',
        'Power Reserve': '70 Hours',
      }),
      stock: 22,
      image_url: '/src/assets/images/watch_diver_steel_1796303828609.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/watch_diver_steel_1796303828609.jpg',
        '/src/assets/images/watch_smart_titanium_1796303828803.jpg',
      ]),
      popularity: 92,
    },
    {
      slug: 'aeterna-titanium-connected',
      name: 'Aeterna Titanium Horizon',
      brand: 'Véron Genève',
      category: 'Smart Watches',
      is_new_arrival: 1,
      is_best_seller: 0,
      is_featured: 1,
      price: 1950,
      discount_price: 1750,
      description:
        'Traditional Swiss case finishing integrated with next-generation biometric telemetry. Housed in grade-5 DLC brushed titanium under sapphire crystal, delivering 14-day battery autonomy, dual-band GPS, and bespoke gold analog complications.',
      colors_json: JSON.stringify([
        { name: 'DLC Titanium / Gold', hex: '#27272A' },
        { name: 'Natural Titanium / Slate', hex: '#71717A' },
      ]),
      styles_json: JSON.stringify(['Fluoroelastomer Sport', 'Perforated Calfskin']),
      specs_json: JSON.stringify({
        Movement: 'Hybrid Swiss Smartwatch Core + AMOLED Sapphire',
        'Case Diameter': '43 mm Grade-5 Titanium',
        'Water Resistance': '100 m / 10 ATM',
        Crystal: 'Edge-to-Edge Curved Sapphire',
        Strap: 'Quick-Release FKM Fluoroelastomer',
        'Power Reserve': '14 Days Active Autonomy',
      }),
      stock: 28,
      image_url: '/src/assets/images/watch_smart_titanium_1796303828803.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/watch_smart_titanium_1796303828803.jpg',
        '/src/assets/images/watch_diver_steel_1796303828609.jpg',
      ]),
      popularity: 88,
    },
    {
      slug: 'nordic-atelier-sunburst',
      name: 'Atelier Sunburst Automatic',
      brand: 'Véron Genève',
      category: 'Casual Watches',
      is_new_arrival: 1,
      is_best_seller: 1,
      is_featured: 1,
      price: 1480,
      discount_price: 1290,
      description:
        'Effortless everyday refinement. A deep midnight-blue radial sunburst dial with diamond-cut baton hands and a discreet 6 o’clock date window, framed in satin-brushed 316L steel on vegetable-tanned cognac leather.',
      colors_json: JSON.stringify([
        { name: 'Midnight Blue / Cognac', hex: '#1E3A5F' },
        { name: 'Chalk Silver / Espresso', hex: '#D4D4D8' },
      ]),
      styles_json: JSON.stringify(['Cognac Calfskin', 'Midnight Suede']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-24 Automatic Date',
        'Case Diameter': '39 mm',
        'Water Resistance': '50 m / 5 ATM',
        Crystal: 'Flat Sapphire with AR Coating',
        Strap: 'Italian Vegetable-Tanned Calfskin',
        'Power Reserve': '48 Hours',
      }),
      stock: 31,
      image_url: '/src/assets/images/watch_casual_minimalist_1796303828580.jpg',
      gallery_json: JSON.stringify([
        '/src/assets/images/watch_casual_minimalist_1796303828580.jpg',
        '/src/assets/images/watch_womens_champagne_1796303828601.jpg',
      ]),
      popularity: 91,
    },
    {
      slug: 'celeste-moonphase-geneve',
      name: 'Céleste Perpetual Moonphase',
      brand: 'Véron Genève',
      category: "Women's Watches",
      is_new_arrival: 1,
      is_best_seller: 0,
      is_featured: 0,
      price: 4900,
      discount_price: null,
      description:
        'Astronomical poetry on the wrist. A solid 18k gold lunar disc tracks the 29.5-day lunar cycle against an aventurine night-sky aperture, accurate to one day in 122 years.',
      colors_json: JSON.stringify([
        { name: 'Aventurine / Champagne Gold', hex: '#C8A253' },
        { name: 'Onyx / White Gold', hex: '#18181B' },
      ]),
      styles_json: JSON.stringify(['Midnight Alligator', 'Gold Link Bracelet']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-55 Automatic Moonphase',
        'Case Diameter': '36 mm',
        'Water Resistance': '50 m / 5 ATM',
        Crystal: 'Domed Sapphire',
        Strap: 'Hand-Finished Midnight Alligator',
        'Power Reserve': '60 Hours',
      }),
      stock: 9,
      image_url: 'svg:moonphase-gold',
      gallery_json: JSON.stringify([
        'svg:moonphase-gold',
        '/src/assets/images/watch_womens_champagne_1796303828601.jpg',
      ]),
      popularity: 85,
    },
    {
      slug: 'grand-regateur-gmt',
      name: 'Grand Régateur Dual-Time GMT',
      brand: 'Véron Genève',
      category: "Men's Watches",
      is_new_arrival: 1,
      is_best_seller: 0,
      is_featured: 0,
      price: 4250,
      discount_price: 3890,
      description:
        'Designed for intercontinental travel with an independently jumping local hour hand and 24-hour sapphire bezel ring. Balances crisp legibility with haute-horlogerie Côtes de Genève finishing.',
      colors_json: JSON.stringify([
        { name: 'Obsidian / Brushed Gold', hex: '#C8A253' },
        { name: 'Slate / Brushed Steel', hex: '#52525B' },
      ]),
      styles_json: JSON.stringify(['Oyster Steel Bracelet', 'Black Saddle Leather']),
      specs_json: JSON.stringify({
        Movement: 'Caliber VG-62 True Flyer GMT Automatic',
        'Case Diameter': '40 mm',
        'Water Resistance': '150 m / 15 ATM',
        Crystal: 'Sapphire Front & Back',
        Strap: 'Brushed Steel Three-Link Bracelet',
        'Power Reserve': '72 Hours',
      }),
      stock: 12,
      image_url: 'svg:gmt-obsidian',
      gallery_json: JSON.stringify([
        'svg:gmt-obsidian',
        '/src/assets/images/watch_chronograph_gold_1796303827110.jpg',
      ]),
      popularity: 87,
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (
      slug, name, brand, category, is_new_arrival, is_best_seller, is_featured,
      price, discount_price, description, colors_json, styles_json, specs_json,
      stock, image_url, gallery_json, popularity
    ) VALUES (
      @slug, @name, @brand, @category, @is_new_arrival, @is_best_seller, @is_featured,
      @price, @discount_price, @description, @colors_json, @styles_json, @specs_json,
      @stock, @image_url, @gallery_json, @popularity
    )
  `);

  const insertReview = db.prepare(`
    INSERT INTO reviews (product_id, author_name, rating, title, comment, verified_purchase)
    VALUES (?, ?, ?, ?, ?, 1)
  `);

  const transaction = db.transaction(() => {
    for (const p of products) {
      const info = insertProduct.run(p);
      const productId = Number(info.lastInsertRowid);

      if (p.slug === 'souverain-tourbillon-obsidian') {
        insertReview.run(
          productId,
          'Julian Vance',
          5,
          'Museum-grade finishing on the wrist',
          'The hand-chamfered bridges catch ambient evening light effortlessly. Delivery from Geneva arrived within 48 hours in an oak presentation box.'
        );
        insertReview.run(
          productId,
          'Henrik Lindqvist',
          5,
          'Remarkable 72-hour reserve accuracy',
          'Running within +1.2 seconds per day over three weeks. Easily rivals heritage pieces twice the price.'
        );
      } else if (p.slug === 'chronographe-royal-18k') {
        insertReview.run(
          productId,
          'Marcus Sterling',
          5,
          'Crisp column-wheel pusher feel',
          'Zero play on the chronograph start pusher and the anthracite dial contrast against the 18k case is extraordinary.'
        );
      } else if (p.slug === 'lumiere-nacre-milanese') {
        insertReview.run(
          productId,
          'Claire Beaumont',
          5,
          'Featherlight and luminous',
          'The mother-of-pearl shifts from warm cream to soft rose under daylight. The Milanese clasp adjusts without tools.'
        );
      } else if (p.slug === 'aquaticus-abyss-300m') {
        insertReview.run(
          productId,
          'Devon Takahashi',
          5,
          'Built like an underwater vault',
          'Took it diving in Okinawa—the 120-click ceramic bezel has zero backplay and the lume lasts until dawn.'
        );
      } else if (p.slug === 'nordic-atelier-sunburst') {
        insertReview.run(
          productId,
          'Soren Lindholm',
          5,
          'My daily architectural dress watch',
          'The 39mm case slips cleanly under a French cuff while the cognac strap broke in within two days.'
        );
      } else {
        insertReview.run(
          productId,
          'Elena Rostova',
          5,
          'Impeccable presentation and precision',
          'Craftsmanship and customer concierge exceeded every expectation.'
        );
      }
    }
  });

  transaction();
}
