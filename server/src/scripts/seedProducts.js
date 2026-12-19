import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { buildSearchPrefixes, slugify } from '../utils/textUtils.js';

/**
 * Deterministic PRNG (Mulberry32) so every developer & benchmark run
 * operates on the exact same catalog data.
 */
function createRng(seed = 20261219) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Every product noun is strictly paired 1-to-1 with its own AI-generated studio photo
 * served locally from /images/products/*.jpg so captions, materials, colors, and
 * images ALWAYS match across all 12,000 seeded products.
 */
const CATALOG_BLUEPRINT = [
  {
    category: 'Cameras & Security',
    brands: ['SafeHome', 'Hi-tech', 'Promonitor', 'VisionGuard', 'OptiCore'],
    priceRange: [1899, 18999],
    items: [
      {
        noun: 'Security Camera',
        image: '/images/products/security-camera.jpg',
        adjectives: ['Wireless', '4K', 'Indoor', 'Smart', 'Compact', 'Night-Vision'],
        models: ['ZV1000', 'Pro 2', 'Essentials', 'Mini S3', 'Guard X'],
        tags: ['security', 'camera', 'wifi', '1080p', '4k', 'wireless', 'indoor'],
      },
      {
        noun: 'Dome Camera',
        image: '/images/products/dome-camera.jpg',
        adjectives: ['Ceiling-Mount', 'HD', '4K', 'Indoor', 'Smart', 'Wide-Angle'],
        models: ['Dome 360', 'Shield V2', 'ClearView', 'Optic S1', 'Pro 4K'],
        tags: ['security', 'camera', 'dome', 'ceiling', '1080p', '4k', 'smart home'],
      },
    ],
  },
  {
    category: 'Electronics',
    brands: ['VoltEdge', 'NordicTech', 'Astra', 'CorePulse', 'Vertex'],
    priceRange: [1299, 14999],
    items: [
      {
        noun: 'Mechanical Keyboard',
        image: '/images/products/mechanical-keyboard.jpg',
        adjectives: ['Wireless', 'Compact 65%', 'Hot-Swap', 'Tactile', 'Low-Latency', 'Bluetooth'],
        models: ['K65 Pro', 'Air V2', 'TypeX', 'Neo', 'Core'],
        tags: ['electronics', 'keyboard', 'mechanical', 'wireless', 'desk', 'gaming'],
      },
      {
        noun: 'Gaming Mouse',
        image: '/images/products/gaming-mouse.jpg',
        adjectives: ['Ergonomic', 'Wireless', 'Matte-Black', 'Lightweight', 'Pro', 'Low-Latency'],
        models: ['M1', 'V2', 'Strike', 'Glide', 'Ultra'],
        tags: ['electronics', 'mouse', 'gaming', 'wireless', 'ergonomic', 'desk'],
      },
    ],
  },
  {
    category: 'Kitchen',
    brands: ['ChefNest', 'KitchPro', 'SteelLine', 'BrewCraft', 'CookMate'],
    priceRange: [1499, 15999],
    items: [
      {
        noun: 'Air Fryer',
        image: '/images/products/air-fryer.jpg',
        adjectives: ['Digital', 'Compact', 'Matte-Black', 'Stainless', 'Smart', 'Oil-Free'],
        models: ['Chef 5L', 'Crisp 4L', 'Prime', 'Daily', 'Pro'],
        tags: ['kitchen', 'cooking', 'air fryer', 'digital', 'appliance', 'smart'],
      },
      {
        noun: 'Pour-Over Kettle',
        image: '/images/products/pour-over-kettle.jpg',
        adjectives: ['Gooseneck', 'Electric', 'Matte-Black', 'Walnut-Handle', 'Precision', 'Stainless'],
        models: ['Brew 2', 'Barista', 'Flow 0.9L', 'Precision', 'Thermo'],
        tags: ['kitchen', 'coffee', 'kettle', 'pour-over', 'electric', 'walnut'],
      },
    ],
  },
  {
    category: 'Lighting',
    brands: ['LumiGrid', 'GlowWorks', 'Helios', 'RayForm', 'WarmArc'],
    priceRange: [999, 8999],
    items: [
      {
        noun: 'Desk Lamp',
        image: '/images/products/desk-lamp.jpg',
        adjectives: ['LED', 'Matte-Black', 'Architectural', 'Dimmable', 'Warm-Light', 'Articulated'],
        models: ['Arc 2', 'Beam', 'Focus', 'Studio', 'Lumen'],
        tags: ['lighting', 'lamp', 'led', 'desk', 'warm', 'minimal'],
      },
      {
        noun: 'Table Lantern',
        image: '/images/products/table-lantern.jpg',
        adjectives: ['Rechargeable', 'Cordless', 'Brushed-Bronze', 'Opal-Globe', 'Warm-Glow', 'Ambient'],
        models: ['Halo', 'Glow', 'Sora', 'Aurora', 'Soft'],
        tags: ['lighting', 'lantern', 'lamp', 'bronze', 'warm', 'cordless'],
      },
    ],
  },
  {
    category: 'Home & Decor',
    brands: ['CosmoKraft', 'TerraHome', 'Atelier', 'LoomCraft', 'BotaniHome'],
    priceRange: [599, 4499],
    items: [
      {
        noun: 'Table Planter',
        image: '/images/products/table-planter.jpg',
        adjectives: ['Sage-Green', 'Matte Ceramic', 'Minimalist', 'Indoor', 'Handcrafted', 'Modern'],
        models: ['Zen Pot', 'Aura', 'Sora', 'Habitat', 'Classic'],
        tags: ['decor', 'planter', 'ceramic', 'plant', 'indoor', 'home', 'minimal'],
      },
    ],
  },
  {
    category: 'Office',
    brands: ['DeskFlow', 'ErgoWorks', 'ModuSpace', 'FocusPro', 'AlignDesk'],
    priceRange: [4999, 24999],
    items: [
      {
        noun: 'Mesh Chair',
        image: '/images/products/mesh-chair.jpg',
        adjectives: ['Ergonomic', 'Breathable', 'Charcoal', 'Adjustable', 'Lumbar-Support', 'Executive'],
        models: ['Flow', 'Flex', 'Prime', 'Tilt', 'Core'],
        tags: ['office', 'chair', 'ergonomic', 'mesh', 'desk', 'wfh'],
      },
    ],
  },
  {
    category: 'Fitness',
    brands: ['AeroFit', 'IronPulse', 'StrideX', 'ZenFlex', 'Kinetik'],
    priceRange: [799, 7999],
    items: [
      {
        noun: 'Dumbbell Set',
        image: '/images/products/dumbbell-set.jpg',
        adjectives: ['Hexagonal', 'Rubber-Coated', 'Matte-Charcoal', 'Anti-Roll', 'Grip', 'Home-Gym'],
        models: ['5kg Pair', '7.5kg Pair', '10kg Pair', 'Core Pair', 'Pro Pair'],
        tags: ['fitness', 'dumbbell', 'workout', 'gym', 'weights', 'home gym'],
      },
    ],
  },
  {
    category: 'Beauty',
    brands: ['PureRoot', 'Botanica', 'DewLab', 'CalmSkin', 'Verdant'],
    priceRange: [399, 3499],
    items: [
      {
        noun: 'Serum',
        image: '/images/products/serum.jpg',
        adjectives: ['Hydrating', 'Amber-Glass', 'Botanical', 'Fragrance-Free', 'Vitamin-C', 'Soothing'],
        models: ['30ml', '50ml', 'Daily', 'Night', 'Glow'],
        tags: ['beauty', 'skincare', 'serum', 'hydrating', 'dropper', 'organic'],
      },
      {
        noun: 'Moisturizer',
        image: '/images/products/moisturizer.jpg',
        adjectives: ['Hydrating', 'Whipped Cream', 'Matte-Jar', 'Gentle', 'Fragrance-Free', 'Barrier-Repair'],
        models: ['50ml', '100ml', 'Daily', 'Sensitive', 'Rich'],
        tags: ['beauty', 'skincare', 'moisturizer', 'cream', 'hydrating', 'daily'],
      },
    ],
  },
];

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function generateProducts(totalCount = 12000) {
  const rng = createRng(20261219);
  const products = [];
  const baseTimestamp = new Date('2026-12-01T00:00:00.000Z').getTime();

  for (let i = 1; i <= totalCount; i += 1) {
    const template = CATALOG_BLUEPRINT[(i - 1) % CATALOG_BLUEPRINT.length];
    const item = template.items[Math.floor(rng() * template.items.length)];
    const brand = pick(rng, template.brands);
    const adjective = pick(rng, item.adjectives);
    const noun = item.noun;
    const model = pick(rng, item.models);
    const name = `${brand} ${adjective} ${noun} ${model}`;
    const sku = `QC-${String(i).padStart(5, '0')}`;
    const slug = `${slugify(name)}-${sku.toLowerCase()}`;

    const [minPrice, maxPrice] = template.priceRange;
    const rawPrice = minPrice + rng() * (maxPrice - minPrice);
    const price = Math.round(rawPrice / 10) * 10 - 1; // e.g., 799, 1499, 2999

    const rating = Number((3.1 + rng() * 1.9).toFixed(1));
    const reviewCount = Math.floor(rng() * 1450);
    const stock = rng() < 0.08 ? 0 : Math.floor(5 + rng() * 180);
    const soldCount = Math.floor(rng() * 2500);

    const selectedTags = Array.from(
      new Set([
        template.category.toLowerCase().split(' ')[0],
        adjective.toLowerCase(),
        noun.toLowerCase().split(' ').pop(),
        ...item.tags.slice(0, 3),
      ])
    );

    const description =
      `${name} by ${brand} is engineered for reliable everyday performance in the ${template.category} category. ` +
      `Features ${adjective.toLowerCase()} build quality, thoughtful ergonomics, and clean modern styling. ` +
      `Ideal for shoppers looking for durable ${noun.toLowerCase()} options with dependable value and fast delivery.`;

    const createdAt = new Date(baseTimestamp - Math.floor(rng() * 365 * 24 * 60 * 60 * 1000));

    const searchPrefixes = buildSearchPrefixes({
      name,
      brand,
      category: template.category,
      tags: selectedTags,
    });

    products.push({
      name,
      nameLower: name.toLowerCase(),
      slug,
      sku,
      description,
      category: template.category,
      brand,
      price: Math.max(99, price),
      rating: Math.min(5, rating),
      reviewCount,
      stock,
      soldCount,
      tags: selectedTags,
      searchPrefixes,
      images: [item.image],
      specs: {
        warranty: rng() > 0.4 ? '1 Year Manufacturer Warranty' : '2 Year Limited Warranty',
        modelCode: model,
        inBox: `${noun}, Quick Start Guide`,
        ...(template.category === 'Cameras & Security'
          ? { resolution: pick(rng, ['720p', 'Full HD (1080p)', '4K (2160p)']), connectivity: pick(rng, ['Wi-Fi', 'PoE', 'Dual-Band Wi-Fi']) }
          : {}),
      },
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    });
  }

  return products;
}

export async function seedDemoUsers() {
  if (process.env.SEED_DEMO_USERS === 'false') return;

  const demoAccounts = [
    {
      name: 'QuickCart Admin',
      email: 'admin@quickcart.dev',
      password: process.env.DEMO_ADMIN_PASSWORD || 'Admin@1234',
      role: 'admin',
    },
    {
      name: 'Demo Shopper',
      email: 'user@quickcart.dev',
      password: process.env.DEMO_USER_PASSWORD || 'User@1234',
      role: 'user',
    },
  ];

  for (const account of demoAccounts) {
    const exists = await User.findOne({ email: account.email });
    if (!exists) {
      const passwordHash = await bcrypt.hash(account.password, 10);
      await User.create({
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
      });
      console.log(`Seeded demo ${account.role}: ${account.email}`);
    }
  }
}

export async function seedDatabase({ count = 12000, reset = false } = {}) {
  if (reset) {
    await Product.deleteMany({});
    console.log('Cleared existing products collection (--reset).');
  }

  const existingCount = await Product.countDocuments();
  if (existingCount >= count && !reset) {
    console.log(`Catalog already contains ${existingCount} products. Use --reset to re-seed.`);
    await seedDemoUsers();
    await Product.syncIndexes();
    return;
  }

  const products = generateProducts(count);
  const batchSize = 1000;

  // Bulk insert in chunks for speed and low memory usage
  for (let i = 0; i < products.length; i += batchSize) {
    const chunk = products.slice(i, i + batchSize);
    await Product.insertMany(chunk, { ordered: false });
    console.log(`Inserted ${Math.min(i + batchSize, products.length)} / ${products.length} products...`);
  }

  await seedDemoUsers();
  console.log('Ensuring MongoDB indexes...');
  await Product.syncIndexes();

  const finalCount = await Product.countDocuments();
  const indexes = await Product.collection.indexes();
  console.log(`Seed complete: ${finalCount} products, ${indexes.length} indexes.`);
}

async function runSeed() {
  const countArg = Number(process.argv[2]) || Number(process.env.SEED_COUNT) || 12000;
  const resetFlag = process.argv.includes('--reset');

  await connectDB();
  console.log('Connected to MongoDB.');
  await seedDatabase({ count: countArg, reset: resetFlag });
  await disconnectDB();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runSeed().catch(async (err) => {
    console.error('Seed failed:', err);
    await disconnectDB();
    process.exit(1);
  });
}
