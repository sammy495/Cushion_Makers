/**
 * Seeds reference data, the owner account, inventory and clearly-marked DEMO products.
 *
 *  - The owner account comes from ADMIN_EMAIL / ADMIN_PASSWORD in backend/.env (never hardcoded).
 *  - Demo products have SKUs starting with "DEMO-" and DEMO prices. Replace or delete them
 *    in the admin catalog before publishing the site.
 *  - Contact details, hours and phone numbers are left EMPTY on purpose.
 *
 * Run: npm run db:seed
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma, closeDb } from '../../src/config/prisma';
import { env } from '../../src/config/env';

async function seedReferenceData() {
  const productCategories = [
    { code: 'UPHOLSTERY', nameEn: 'Upholstery & Soft Furnishing', nameMr: 'अपहोल्स्ट्री व सॉफ्ट फर्निशिंग' },
    { code: 'METAL', nameEn: 'Metal Fabrication', nameMr: 'मेटल फॅब्रिकेशन' },
    { code: 'ELECTRICAL', nameEn: 'Electrical, Lighting & Audio', nameMr: 'इलेक्ट्रिकल, लायटिंग व ऑडिओ' },
    { code: 'WOODWORK', nameEn: 'Woodwork & Flooring', nameMr: 'लाकूडकाम व फ्लोअरिंग' },
    { code: 'OTHER', nameEn: 'Other Customisation', nameMr: 'इतर कस्टमायझेशन' },
  ];
  for (const c of productCategories) {
    await prisma.productCategory.upsert({ where: { code: c.code }, update: c, create: c });
  }

  const vehicleCategories = [
    { code: '2W', nameEn: 'Two-Wheelers', nameMr: 'दुचाकी', sortOrder: 1 },
    { code: 'AR', nameEn: 'Auto-Rickshaws', nameMr: 'ऑटो-रिक्षा', sortOrder: 2 },
    { code: 'TT', nameEn: 'Tempo Travellers / Vans', nameMr: 'टेम्पो ट्रॅव्हलर / व्हॅन', sortOrder: 3 },
    { code: '4W', nameEn: 'Four-Wheelers', nameMr: 'चारचाकी', sortOrder: 4 },
  ];
  for (const c of vehicleCategories) {
    await prisma.vehicleCategory.upsert({ where: { code: c.code }, update: c, create: c });
  }

  const cat = async (code: string) => (await prisma.vehicleCategory.findUniqueOrThrow({ where: { code } })).id;
  const vehicles = [
    { slug: 'tvs-jupiter', cat: '2W', nameEn: 'TVS Jupiter', nameMr: 'टीव्हीएस ज्युपिटर' },
    { slug: 'honda-activa', cat: '2W', nameEn: 'Honda Activa', nameMr: 'होंडा ॲक्टिव्हा' },
    { slug: 'bajaj-re-auto', cat: 'AR', nameEn: 'Bajaj RE Auto-Rickshaw', nameMr: 'बजाज RE ऑटो-रिक्षा' },
    { slug: 'force-traveller', cat: 'TT', nameEn: 'Force Traveller 12-Seater', nameMr: 'फोर्स ट्रॅव्हलर १२ सीटर' },
    { slug: 'maruti-swift', cat: '4W', nameEn: 'Maruti Suzuki Swift', nameMr: 'मारुती सुझुकी स्विफ्ट' },
    { slug: 'mahindra-bolero', cat: '4W', nameEn: 'Mahindra Bolero', nameMr: 'महिंद्रा बोलेरो' },
  ];
  for (const v of vehicles) {
    const categoryId = await cat(v.cat);
    await prisma.vehicle.upsert({
      where: { slug: v.slug },
      update: { nameEn: v.nameEn, nameMr: v.nameMr, categoryId },
      create: { slug: v.slug, nameEn: v.nameEn, nameMr: v.nameMr, categoryId },
    });
  }

  const settings: Record<string, string> = {
    businessName: 'Santosh and Guru Auto Interiors',
    address: 'Sawantwadi, Sindhudurg, Konkan, Maharashtra, India',
    phone: '',
    whatsapp: '',
    openingHours: '',
    businessDescription: 'Vehicle interior customisation, upholstery, fabrication and electrical accessories.',
    logoPath: '',
    ownersPhotoPath: '',
    socialLinks: '',
    pricesVisible: 'false',
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.siteSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  const inventory = [
    { name: 'Rexine', unit: 'meters', currentStock: 60, reorderLevel: 25, unitCost: 180 },
    { name: 'Waterproof Fabric', unit: 'meters', currentStock: 12, reorderLevel: 20, unitCost: 260 },
    { name: 'Foam', unit: 'kg', currentStock: 60, reorderLevel: 30, unitCost: 90 },
    { name: 'MS Pipe', unit: 'units', currentStock: 8, reorderLevel: 10, unitCost: 600 },
    { name: 'LED Accessories', unit: 'units', currentStock: 14, reorderLevel: 6, unitCost: 350 },
  ];
  for (const item of inventory) {
    await prisma.inventoryItem.upsert({ where: { name: item.name }, update: {}, create: item });
  }
}

async function seedOwner() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before seeding the owner account.');
  }
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await prisma.user.upsert({
    where: { email: env.ADMIN_EMAIL.toLowerCase() },
    update: {},
    create: { email: env.ADMIN_EMAIL.toLowerCase(), passwordHash, name: 'Owner', role: 'ADMIN' },
  });
}

async function seedDemoProducts() {
  const existing = await prisma.product.count({ where: { sku: { startsWith: 'DEMO-' } } });
  if (existing > 0) {
    console.log(`Demo products already present (${existing}). Skipping demo product seed.`);
    return;
  }

  const ids = async (code: string) => (await prisma.productCategory.findUniqueOrThrow({ where: { code } })).id;
  const veh = async (slug: string) => (await prisma.vehicle.findUniqueOrThrow({ where: { slug } })).id;
  const inv = async (name: string) => (await prisma.inventoryItem.findUniqueOrThrow({ where: { name } })).id;

  const demo = [
    {
      sku: 'DEMO-SC-001', category: 'UPHOLSTERY', nameEn: 'Quilted Seat Cover', nameMr: 'क्विल्टेड सीट कव्हर',
      description: 'DEMO – quilted seat cover, fitted per seat.', sellingPrice: 750, raw: 300, labour: 120, wastage: 8,
      vehicles: ['tvs-jupiter', 'honda-activa'],
      grades: [
        { name: 'Standard Rexine', priceMultiplier: 1, costMultiplier: 1, isDefault: true },
        { name: 'Premium Rexine', priceMultiplier: 1.25, costMultiplier: 1.2, isDefault: false },
        { name: 'Heavy-Duty Waterproof', priceMultiplier: 1.5, costMultiplier: 1.4, isDefault: false },
      ],
      materials: [{ inv: 'Rexine', qty: 1.2 }],
    },
    {
      sku: 'DEMO-WP-002', category: 'UPHOLSTERY', nameEn: 'Waterproof Rexine Roof Hood', nameMr: 'वॉटरप्रूफ रेक्सिन रूफ हूड',
      description: 'DEMO – waterproof roof hood for auto-rickshaw.', sellingPrice: 3500, raw: 1500, labour: 600, wastage: 12,
      vehicles: ['bajaj-re-auto'],
      grades: [{ name: 'Standard', priceMultiplier: 1, costMultiplier: 1, isDefault: true }],
      materials: [{ inv: 'Waterproof Fabric', qty: 4 }],
    },
    {
      sku: 'DEMO-MS-003', category: 'METAL', nameEn: 'Front Pipe Bumper', nameMr: 'फ्रंट पाईप बंपर',
      description: 'DEMO – front pipe bumper for auto-rickshaw.', sellingPrice: 2200, raw: 900, labour: 480, wastage: 7,
      vehicles: ['bajaj-re-auto'],
      grades: [{ name: 'MS Metal', priceMultiplier: 1, costMultiplier: 1, isDefault: true }],
      materials: [{ inv: 'MS Pipe', qty: 2 }],
    },
    {
      sku: 'DEMO-LED-004', category: 'ELECTRICAL', nameEn: 'Roof LED Bar', nameMr: 'रूफ LED बार',
      description: 'DEMO – roof LED bar with wiring.', sellingPrice: 1600, raw: 650, labour: 240, wastage: 5,
      vehicles: ['bajaj-re-auto'],
      grades: [],
      materials: [{ inv: 'LED Accessories', qty: 1 }],
    },
    {
      sku: 'DEMO-VAN-005', category: 'ELECTRICAL', nameEn: 'Starlight LED Ceiling', nameMr: 'स्टारलाइट LED सीलिंग',
      description: 'DEMO – priced after inspection (no fixed price).', sellingPrice: null, raw: 2400, labour: 1500, wastage: 5,
      pricingTier: 'CUSTOM_ESTIMATE' as const, vehicles: ['force-traveller'],
      grades: [],
      materials: [{ inv: 'LED Accessories', qty: 3 }],
    },
    {
      sku: 'DEMO-4W-006', category: 'UPHOLSTERY', nameEn: 'Bucket-Fit Seat Covers', nameMr: 'बकेट-फिट सीट कव्हर',
      description: 'DEMO – bucket-fit seat covers for front seats.', sellingPrice: 4500, raw: 1700, labour: 480, wastage: 9,
      vehicles: ['maruti-swift', 'mahindra-bolero'],
      grades: [{ name: 'Standard Rexine', priceMultiplier: 1, costMultiplier: 1, isDefault: true }],
      materials: [{ inv: 'Rexine', qty: 3 }],
    },
  ];

  for (const d of demo) {
    const product = await prisma.product.create({
      data: {
        sku: d.sku,
        categoryId: await ids(d.category),
        nameEn: d.nameEn,
        nameMr: d.nameMr,
        description: d.description,
        pricingTier: d.pricingTier ?? 'FIXED',
        sellingPrice: d.sellingPrice,
        rawMaterialCost: d.raw,
        labourCost: d.labour,
        wastagePct: d.wastage,
      },
    });
    for (const slug of d.vehicles) {
      await prisma.productVehicle.create({ data: { productId: product.id, vehicleId: await veh(slug) } });
    }
    for (const g of d.grades) {
      await prisma.materialGrade.create({ data: { ...g, productId: product.id } });
    }
    for (const m of d.materials) {
      await prisma.productMaterial.create({ data: { productId: product.id, inventoryItemId: await inv(m.inv), quantityPerUnit: m.qty } });
    }
  }
  console.log(`Seeded ${demo.length} DEMO products (SKUs start with DEMO-). Replace them in the admin catalog.`);
}

async function main() {
  await seedReferenceData();
  await seedOwner();
  await seedDemoProducts();
  console.log('Seed complete.');
}

main()
  .catch((err: Error) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
