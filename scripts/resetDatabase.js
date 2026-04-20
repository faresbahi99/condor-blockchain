const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');

const MONGODB_URI = 'mongodb://127.0.0.1:27017';
const DB_NAME = 'condor_buzz';

const usersData = [
  { email: 'admin@condor.com', password: 'Admin@123456', name: 'Ahmed Benali', role: 'MANAGEMENT', isActive: true, isVerified: true },
  { email: 'distributor1@condor.com', password: 'Dist@123', name: 'Mohamed Lamine', role: 'DISTRIBUTOR', distributorId: 'DIST-001', companyName: 'Electro Distribution SARL', isActive: true, isVerified: true },
  { email: 'distributor2@condor.com', password: 'Dist@456', name: 'Karim Hadjadj', role: 'DISTRIBUTOR', distributorId: 'DIST-002', companyName: 'Tech Plus Algiers', isActive: true, isVerified: true },
  { email: 'factory1@condor.com', password: 'Factory@123', name: 'Ali Benyahia', role: 'FACTORY', factoryLine: 'LINE-A', isActive: true, isVerified: true },
  { email: 'pos1@store.com', password: 'Pos@123', name: 'Electro Store Algiers', role: 'POS', posId: 'POS-001', assignedDistributorId: 'DIST-001', isActive: true, isVerified: true },
];

async function resetDatabase() {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    console.log('🔄 Connecting...');
    await client.connect();
    console.log('✅ Connected');

    const db = client.db(DB_NAME);
    await db.dropDatabase();
    console.log('🗑️ Dropped database');

    const usersCollection = db.collection('users');
    for (const user of usersData) {
      user.password = await bcrypt.hash(user.password, 10);
      await usersCollection.insertOne(user);
    }
    console.log(`✅ Created ${usersData.length} users`);

    console.log('\n🔐 LOGIN CREDENTIALS:');
    console.log('MANAGEMENT: admin@condor.com / Admin@123456');
    console.log('DISTRIBUTOR: distributor1@condor.com / Dist@123');
    console.log('FACTORY: factory1@condor.com / Factory@123');
    console.log('POS: pos1@store.com / Pos@123');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  } finally {
    await client.close();
    process.exit(0);
  }
}

resetDatabase();