const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGODB_URI = 'mongodb://127.0.0.1:27017';
const DB_NAME = 'condor_buzz';

const usersToAdd = [
  { email: 'admin@condor.com', password: 'Admin@123456', name: 'Ahmed Benali', role: 'MANAGEMENT', isActive: true, isVerified: true },
  { email: 'distributor1@condor.com', password: 'Dist@123', name: 'Mohamed Lamine', role: 'DISTRIBUTOR', distributorId: 'DIST-001', companyName: 'Electro Distribution SARL', isActive: true, isVerified: true },
  { email: 'distributor2@condor.com', password: 'Dist@456', name: 'Karim Hadjadj', role: 'DISTRIBUTOR', distributorId: 'DIST-002', companyName: 'Tech Plus Algiers', isActive: true, isVerified: true },
  { email: 'factory1@condor.com', password: 'Factory@123', name: 'Ali Benyahia', role: 'FACTORY', factoryLine: 'LINE-A', isActive: true, isVerified: true },
  { email: 'pos1@store.com', password: 'Pos@123', name: 'Electro Store Algiers', role: 'POS', posId: 'POS-001', assignedDistributorId: 'DIST-001', isActive: true, isVerified: true },
];

async function addUsers() {
  const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });
  try {
    console.log('🔄 Connecting to MongoDB...');
    await client.connect();
    console.log('✅ Connected to MongoDB');

    const db = client.db(DB_NAME);
    const usersCollection = db.collection('users');

    // اختبار الاتصال
    await db.command({ ping: 1 });
    console.log('✅ Database responsive');

    let added = 0, skipped = 0;
    for (const u of usersToAdd) {
      const existing = await usersCollection.findOne({ email: u.email });
      if (existing) {
        console.log(`⚠️ Skipped (exists): ${u.email}`);
        skipped++;
        continue;
      }
      const hashedPassword = await bcrypt.hash(u.password, 10);
      const newUser = { ...u, password: hashedPassword };
      await usersCollection.insertOne(newUser);
      console.log(`✅ Added: ${u.email} (${u.role})`);
      added++;
    }
    console.log(`\n📊 Added: ${added}, Skipped: ${skipped}`);
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await client.close();
    console.log('🔌 Disconnected');
    process.exit(0);
  }
}

addUsers();