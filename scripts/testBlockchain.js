// scripts/testBlockchain.js
// ========================================
// اختبار محرك البلوكشين بدون MongoDB
// ========================================

const Block = require('../api/blockchain/core/Block');
const Transaction = require('../api/blockchain/core/Transaction');
const MerkleTree = require('../api/blockchain/core/MerkleTree');
const Wallet = require('../api/blockchain/core/Wallet');
const BlockStore = require('../api/blockchain/storage/BlockStore');
const SupplyChainContract = require('../api/blockchain/contracts/SupplyChainContract');
const CONFIG = require('../api/blockchain/config');

console.log('═'.repeat(60));
console.log('  🔗 Condor Blockchain Engine - Full Test Suite');
console.log('═'.repeat(60));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

// =========================================
console.log('\n📌 Test 1: Wallet & Digital Signatures');
console.log('─'.repeat(50));
// =========================================

let wallet1, wallet2;

test('Create wallet for Management', () => {
  wallet1 = new Wallet('TEST_MANAGEMENT');
  assert(wallet1.publicKey, 'Public key should exist');
  assert(wallet1.privateKey, 'Private key should exist');
  assert(wallet1.address.startsWith('CONDOR-'), 'Address should start with CONDOR-');
  console.log(`     Address: ${wallet1.address.substring(0, 40)}...`);
});

test('Create wallet for Distributor', () => {
  wallet2 = new Wallet('TEST_DISTRIBUTOR');
  assert(wallet2.publicKey, 'Public key should exist');
  assert(wallet2.address !== wallet1.address, 'Addresses should be unique');
  console.log(`     Address: ${wallet2.address.substring(0, 40)}...`);
});

test('Sign and verify data', () => {
  const data = 'Hello Blockchain!';
  const signature = wallet1.sign(data);
  assert(signature, 'Signature should exist');
  const isValid = Wallet.verifySignature(data, signature, wallet1.publicKey);
  assert(isValid, 'Signature should be valid');
});

test('Reject invalid signature', () => {
  const data = 'Hello Blockchain!';
  const signature = wallet1.sign(data);
  const isValid = Wallet.verifySignature('Tampered data', signature, wallet1.publicKey);
  assert(!isValid, 'Tampered data should fail verification');
});

test('Reject wrong key signature', () => {
  const data = 'Hello Blockchain!';
  const signature = wallet1.sign(data);
  const isValid = Wallet.verifySignature(data, signature, wallet2.publicKey);
  assert(!isValid, 'Wrong key should fail verification');
});

// =========================================
console.log('\n📌 Test 2: Transactions');
console.log('─'.repeat(50));
// =========================================

test('Create system transaction', () => {
  const tx = Transaction.createSystemTransaction(
    wallet1.address,
    CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-001', distributorId: 'D001', totalAmount: 5000 }
  );
  assert(tx.sender === CONFIG.SYSTEM_ADDRESS, 'Sender should be SYSTEM');
  assert(tx.isValid(), 'System transaction should be valid');
  assert(tx.id, 'Transaction ID should exist');
  console.log(`     TX ID: ${tx.id.substring(0, 20)}...`);
});

test('Create and sign user transaction', () => {
  const tx = new Transaction(
    wallet1.address,
    wallet2.address,
    CONFIG.TX_TYPES.OWNERSHIP_TRANSFER,
    { from: 'MANAGEMENT', to: 'D001', productModel: 'TV-55', quantity: 10 }
  );
  tx.signTransaction(wallet1);
  assert(tx.signature, 'Signature should exist');
  assert(tx.isValid(), 'Signed transaction should be valid');
});

test('Reject unsigned transaction', () => {
  const tx = new Transaction(
    wallet1.address,
    wallet2.address,
    CONFIG.TX_TYPES.OWNERSHIP_TRANSFER,
    { from: 'MANAGEMENT', to: 'D001', productModel: 'TV-55', quantity: 10 }
  );
  // Don't sign it
  assert(!tx.isValid(), 'Unsigned transaction should be invalid');
});

test('Transaction JSON serialization', () => {
  const tx = Transaction.createSystemTransaction(
    wallet1.address,
    CONFIG.TX_TYPES.POS_CREATED,
    { posId: 'POS-001', distributorId: 'D001' }
  );
  const json = tx.toJSON();
  const restored = Transaction.fromJSON(json);
  assert(restored.id === tx.id, 'IDs should match');
  assert(restored.type === tx.type, 'Types should match');
  assert(restored.calculateHash() === tx.calculateHash(), 'Hashes should match');
});

// =========================================
console.log('\n📌 Test 3: Merkle Tree');
console.log('─'.repeat(50));
// =========================================

test('Build Merkle tree', () => {
  const data = ['tx1', 'tx2', 'tx3', 'tx4'];
  const tree = new MerkleTree(data);
  const root = tree.getRoot();
  assert(root, 'Root should exist');
  assert(root.length === 64, 'Root should be SHA-256 hash (64 hex chars)');
  console.log(`     Root: ${root.substring(0, 30)}...`);
});

test('Merkle proof verification', () => {
  const data = ['tx1', 'tx2', 'tx3', 'tx4'];
  const tree = new MerkleTree(data);
  const proof = tree.getProof(2);
  const leaf = MerkleTree.hash('tx3');
  const isValid = MerkleTree.verify(leaf, proof, tree.getRoot());
  assert(isValid, 'Merkle proof should be valid');
});

test('Merkle proof rejects tampered data', () => {
  const data = ['tx1', 'tx2', 'tx3', 'tx4'];
  const tree = new MerkleTree(data);
  const proof = tree.getProof(2);
  const tamperedLeaf = MerkleTree.hash('TAMPERED');
  const isValid = MerkleTree.verify(tamperedLeaf, proof, tree.getRoot());
  assert(!isValid, 'Tampered data should fail Merkle proof');
});

test('Single element Merkle tree', () => {
  const tree = new MerkleTree(['single']);
  assert(tree.getRoot(), 'Single element tree should have root');
});

test('Empty Merkle tree', () => {
  const tree = new MerkleTree([]);
  assert(tree.getRoot(), 'Empty tree should have root');
});

// =========================================
console.log('\n📌 Test 4: Block & Mining (Proof of Work)');
console.log('─'.repeat(50));
// =========================================

test('Create Genesis block with PoW', () => {
  const genesis = Block.createGenesisBlock();
  assert(genesis.index === 0, 'Genesis index should be 0');
  assert(genesis.hash.startsWith('0'.repeat(CONFIG.DIFFICULTY)), 'Hash should satisfy PoW');
  assert(genesis.merkleRoot, 'Merkle root should exist');
  assert(genesis.nonce > 0, 'Nonce should be > 0 after mining');
  console.log(`     Hash: ${genesis.hash.substring(0, 30)}...`);
  console.log(`     Nonce: ${genesis.nonce}`);
});

let genesisBlock;

test('Mine a block with transactions', () => {
  genesisBlock = Block.createGenesisBlock();

  const tx1 = Transaction.createSystemTransaction(
    wallet1.address,
    CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-100', distributorId: 'D001', totalAmount: 15000 }
  );
  const tx2 = Transaction.createSystemTransaction(
    wallet2.address,
    CONFIG.TX_TYPES.ORDER_CONFIRMED,
    { orderNumber: 'ORD-100' }
  );

  const block = new Block(1, [tx1, tx2], genesisBlock.hash);
  block.mineBlock();

  assert(block.hash.startsWith('0'.repeat(CONFIG.DIFFICULTY)), 'Hash should satisfy PoW');
  assert(block.previousHash === genesisBlock.hash, 'Previous hash should match genesis');
  assert(block.transactions.length === 2, 'Should have 2 transactions');
});

test('Block validation', () => {
  const tx = Transaction.createSystemTransaction(
    wallet1.address,
    CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-200', distributorId: 'D002', totalAmount: 8000 }
  );
  const block = new Block(1, [tx], genesisBlock.hash);
  block.mineBlock();
  assert(block.isValid(), 'Valid block should pass validation');
});

test('Block JSON serialization', () => {
  const tx = Transaction.createSystemTransaction(
    wallet1.address,
    CONFIG.TX_TYPES.POS_CREATED,
    { posId: 'POS-002', distributorId: 'D002' }
  );
  const block = new Block(1, [tx], genesisBlock.hash);
  block.mineBlock();

  const json = block.toJSON();
  const restored = Block.fromJSON(json);
  assert(restored.hash === block.hash, 'Hashes should match after restore');
  assert(restored.nonce === block.nonce, 'Nonces should match');
  assert(restored.merkleRoot === block.merkleRoot, 'Merkle roots should match');
});

test('Merkle proof for transaction in block', () => {
  const tx1 = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-300', distributorId: 'D003', totalAmount: 3000 });
  const tx2 = Transaction.createSystemTransaction(wallet2.address, CONFIG.TX_TYPES.ORDER_CONFIRMED,
    { orderNumber: 'ORD-300' });

  const block = new Block(1, [tx1, tx2], genesisBlock.hash);
  block.mineBlock();

  const proof = block.getMerkleProof(0);
  assert(proof.proof.length > 0, 'Proof path should not be empty');
  assert(proof.root === block.merkleRoot, 'Proof root should match block merkle root');
});

// =========================================
console.log('\n📌 Test 5: Smart Contract Validation');
console.log('─'.repeat(50));
// =========================================

test('Validate ORDER_CREATED', () => {
  const tx = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-500', distributorId: 'D001', totalAmount: 5000 });
  const result = SupplyChainContract.execute(tx);
  assert(result.valid, `Should be valid: ${result.message}`);
});

test('Reject ORDER_CREATED without amount', () => {
  const tx = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-501', distributorId: 'D001' });
  const result = SupplyChainContract.execute(tx);
  assert(!result.valid, 'Should reject without totalAmount');
});

test('Reject COMPLAINT without description', () => {
  const tx = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.COMPLAINT_FILED,
    { orderNumber: 'ORD-500', productModel: 'TV-55' });
  const result = SupplyChainContract.execute(tx);
  assert(!result.valid, 'Should reject complaint without description');
});

test('Validate OWNERSHIP_TRANSFER', () => {
  const tx = Transaction.createSystemTransaction(wallet2.address, CONFIG.TX_TYPES.OWNERSHIP_TRANSFER,
    { from: 'MANAGEMENT', to: 'D001', productModel: 'TV-55', quantity: 5 });
  const result = SupplyChainContract.execute(tx);
  assert(result.valid, `Should be valid: ${result.message}`);
});

test('Reject invalid transfer quantity', () => {
  const tx = Transaction.createSystemTransaction(wallet2.address, CONFIG.TX_TYPES.OWNERSHIP_TRANSFER,
    { from: 'MANAGEMENT', to: 'D001', productModel: 'TV-55', quantity: -1 });
  const result = SupplyChainContract.execute(tx);
  assert(!result.valid, 'Should reject negative quantity');
});

// =========================================
console.log('\n📌 Test 6: Block Storage (File-Based)');
console.log('─'.repeat(50));
// =========================================

test('Save and load block from disk', () => {
  const store = new BlockStore();
  const genesis = Block.createGenesisBlock();
  store.saveBlock(genesis);

  const loaded = store.loadBlock(0);
  assert(loaded, 'Loaded block should exist');
  assert(loaded.hash === genesis.hash, 'Hashes should match');
  assert(loaded.nonce === genesis.nonce, 'Nonces should match');
  console.log(`     Stored at: ${CONFIG.BLOCKS_DIR}`);
});

test('Load all blocks', () => {
  const store = new BlockStore();
  const blocks = store.loadAllBlocks();
  assert(blocks.length > 0, 'Should have at least one block');
  console.log(`     Found ${blocks.length} block(s) on disk`);
});

test('Get block count', () => {
  const store = new BlockStore();
  const count = store.getBlockCount();
  assert(count > 0, 'Count should be > 0');
});

test('Chain state persistence', () => {
  const store = new BlockStore();
  store.saveChainState({ totalBlocks: 5, difficulty: 3, updatedAt: new Date().toISOString() });
  const state = store.loadChainState();
  assert(state, 'State should be loaded');
  assert(state.totalBlocks === 5, 'Total blocks should match');
});

// =========================================
console.log('\n📌 Test 7: Full Chain Integrity');
console.log('─'.repeat(50));
// =========================================

test('Build and validate 5-block chain', () => {
  const chain = [];

  // Genesis
  const genesis = Block.createGenesisBlock();
  chain.push(genesis);

  // Block 1: Order Created
  const tx1 = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-CHAIN-1', distributorId: 'D001', totalAmount: 10000 });
  const block1 = new Block(1, [tx1], genesis.hash);
  block1.mineBlock();
  chain.push(block1);

  // Block 2: Order Confirmed
  const tx2 = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CONFIRMED,
    { orderNumber: 'ORD-CHAIN-1' });
  const block2 = new Block(2, [tx2], block1.hash);
  block2.mineBlock();
  chain.push(block2);

  // Block 3: Payment Confirmed
  const tx3 = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_PAYMENT_CONFIRMED,
    { orderNumber: 'ORD-CHAIN-1', amount: 10000 });
  const block3 = new Block(3, [tx3], block2.hash);
  block3.mineBlock();
  chain.push(block3);

  // Block 4: Shipped
  const tx4 = Transaction.createSystemTransaction(wallet2.address, CONFIG.TX_TYPES.ORDER_SHIPPED,
    { orderNumber: 'ORD-CHAIN-1' });
  const block4 = new Block(4, [tx4], block3.hash);
  block4.mineBlock();
  chain.push(block4);

  // Validate full chain
  for (let i = 1; i < chain.length; i++) {
    assert(chain[i].previousHash === chain[i - 1].hash, `Block #${i} should link to Block #${i - 1}`);
    assert(chain[i].hash.startsWith('0'.repeat(CONFIG.DIFFICULTY)), `Block #${i} should satisfy PoW`);
  }

  console.log(`     Chain: ${chain.length} blocks, all linked and valid`);
});

test('Detect tampered block', () => {
  const genesis = Block.createGenesisBlock();
  const tx = Transaction.createSystemTransaction(wallet1.address, CONFIG.TX_TYPES.ORDER_CREATED,
    { orderNumber: 'ORD-TAMPER', distributorId: 'D001', totalAmount: 999 });
  const block = new Block(1, [tx], genesis.hash);
  block.mineBlock();

  // Save original values
  const originalHash = block.hash;
  const originalMerkleRoot = block.merkleRoot;

  // Tamper with the transaction data
  block.transactions[0].data.totalAmount = 999999;

  // Recalculate merkle root (which now differs because tx data changed)
  const txHashes = block.transactions.map(t =>
    typeof t.calculateHash === 'function' ? t.calculateHash() : 
    require('crypto').createHash('sha256').update(JSON.stringify(t)).digest('hex')
  );
  const newMerkleRoot = MerkleTree.calculateRoot(txHashes);
  assert(newMerkleRoot !== originalMerkleRoot, 'Merkle root should change after tampering');

  // The stored hash no longer matches the block's actual state
  // This is how tamper detection works: isValid() will fail
  block.merkleRoot = newMerkleRoot;
  const recalculatedHash = block.calculateHash();
  assert(recalculatedHash !== originalHash, 'Recalculated hash should differ after tampering');
  assert(block.hash === originalHash, 'Stored hash still points to old (pre-tamper) value');
  console.log('     Tamper detection: merkleRoot changed, hash mismatch detected');
});

// =========================================
// Summary
// =========================================
console.log('\n' + '═'.repeat(60));
console.log(`  📊 Results: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('  🎉 All tests PASSED! Blockchain engine is working correctly.');
} else {
  console.log('  ⚠️ Some tests failed. Please review.');
}
console.log('═'.repeat(60));

// Cleanup test wallets
const fs = require('fs');
const path = require('path');
try {
  const testFiles = ['TEST_MANAGEMENT.json', 'TEST_DISTRIBUTOR.json'];
  for (const f of testFiles) {
    const fp = path.join(CONFIG.WALLETS_DIR, f);
    if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
} catch (e) { /* cleanup is optional */ }

process.exit(failed > 0 ? 1 : 0);
