const { MongoClient } = require('mongodb');

const MONGODB_URI = 'mongodb://127.0.0.1:27017';
const DB_NAME = 'condor_buzz';

const PRODUCTS_DATA = [
  { productModel: 'TV55', name: 'SMART TV 55" 4K', price: 55000, category: 'TV', description: '4K Ultra HD Smart TV' },
  { productModel: 'TV65', name: 'SMART TV 65" 4K', price: 78000, category: 'TV', description: '4K Ultra HD Smart TV' },
  { productModel: 'REF-SBS', name: 'Refrigerator Side-by-Side', price: 120000, category: 'Refrigerator', description: 'Side-by-Side Refrigerator' },
  { productModel: 'WASH9', name: 'Washing Machine 9kg', price: 45000, category: 'Washing Machine', description: '9kg Washing Machine' },
  { productModel: 'AC18', name: 'Air Conditioner 18000 BTU', price: 68000, category: 'AC', description: 'Inverter AC 18000 BTU' },
  { productModel: 'MW30', name: 'Microwave Oven 30L', price: 15000, category: 'Microwave', description: '30L Microwave Oven' },
  { productModel: 'PHONE-X', name: 'Smartphone X Pro', price: 32000, category: 'Phone', description: '6.7" OLED, 128GB' },
  { productModel: 'TAB10', name: 'Tablet 10"', price: 25000, category: 'Tablet', description: '10" Tablet, 64GB' },
];

const UNITS_PER_MODEL = {
  TV55: 120, TV65: 80, 'REF-SBS': 50, WASH9: 100,
  AC18: 70, MW30: 200, 'PHONE-X': 300, TAB10: 150,
};

function generateSerialNumber(productModel, index) {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${productModel}-${dateStr}-${String(index).padStart(4, '0')}`;
}

async function createMockProducts() {
  const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });
  try {
    console.log('🔄 Connecting to MongoDB...');
    await client.connect();
    console.log('✅ Connected to MongoDB');

    const db = client.db(DB_NAME);
    const productsCollection = db.collection('products');
    const unitsCollection = db.collection('productunits');

    await productsCollection.drop().catch(() => console.log('No products collection to drop'));
    await unitsCollection.drop().catch(() => console.log('No productunits collection to drop'));
    console.log('🗑️ Collections dropped (or not present)');

    for (const p of PRODUCTS_DATA) {
      await productsCollection.insertOne(p);
      console.log(`✅ Product: ${p.productModel} - ${p.name} (${p.price} DZD)`);
    }

    let totalUnits = 0;
    for (const p of PRODUCTS_DATA) {
      const count = UNITS_PER_MODEL[p.productModel] || 0;
      const units = [];
      for (let i = 1; i <= count; i++) {
        units.push({
          serialNumber: generateSerialNumber(p.productModel, i),
          productModel: p.productModel,
          status: 'IN_STOCK',
          owner: 'MANAGEMENT',
        });
      }
      if (units.length) {
        await unitsCollection.insertMany(units);
        console.log(`   ✅ Created ${units.length} units for ${p.productModel}`);
        totalUnits += units.length;
      }
    }

    console.log(`\n✅ Total product models: ${PRODUCTS_DATA.length}`);
    console.log(`✅ Total individual units (with serial numbers): ${totalUnits}`);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await client.close();
    console.log('🔌 Disconnected');
    process.exit(0);
  }
}

createMockProducts();