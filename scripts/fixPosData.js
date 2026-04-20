const { MongoClient } = require('mongodb');

const MONGODB_URI = 'mongodb://127.0.0.1:27017';
const DB_NAME = 'condor_buzz';

async function fixPosLocation() {
  const client = new MongoClient(MONGODB_URI);
  try {
    await client.connect();
    const db = client.db(DB_NAME);
    const users = db.collection('users');
    const result = await users.updateMany(
      { role: 'POS', location: { $exists: false } },
      { $set: { location: '' } }
    );
    console.log(`✅ Updated ${result.modifiedCount} POS records with location field`);
  } catch (err) {
    console.error('❌ Error:', err);
  } finally {
    await client.close();
  }
}
fixPosLocation();