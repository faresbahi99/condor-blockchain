// scripts/testP2P.js
// ========================================
// اختبار شبكة P2P - محاكاة عقدتين
// ========================================

const Blockchain = require('../api/blockchain/core/Blockchain');
const Block = require('../api/blockchain/core/Block');
const Transaction = require('../api/blockchain/core/Transaction');
const P2PNode = require('../api/blockchain/network/P2PNode');
const CONFIG = require('../api/blockchain/config');

console.log('═'.repeat(60));
console.log('  🌐 Condor P2P Network - Two Node Simulation');
console.log('═'.repeat(60));

let passed = 0;
let failed = 0;

function assert(condition, msg) {
  if (!condition) throw new Error(msg || 'Assertion failed');
}

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err) {
    console.log(`  ❌ ${name}: ${err.message}`);
    failed++;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTests() {
  // =========================================
  console.log('\n📌 Test 1: Create Two Independent Blockchains');
  console.log('─'.repeat(50));
  // =========================================

  // تعديل مسارات التخزين لتجنب التعارض
  const originalBlocksDir = CONFIG.BLOCKS_DIR;
  const originalWalletsDir = CONFIG.WALLETS_DIR;
  const originalChainState = CONFIG.CHAIN_STATE_FILE;

  // Node A
  const path = require('path');
  CONFIG.BLOCKS_DIR = path.join(__dirname, '../blockchain-data-test/nodeA/blocks');
  CONFIG.WALLETS_DIR = path.join(__dirname, '../blockchain-data-test/nodeA/wallets');
  CONFIG.CHAIN_STATE_FILE = path.join(__dirname, '../blockchain-data-test/nodeA/chain-state.json');

  const blockchainA = new Blockchain();
  await blockchainA.initialize();

  // Node B
  CONFIG.BLOCKS_DIR = path.join(__dirname, '../blockchain-data-test/nodeB/blocks');
  CONFIG.WALLETS_DIR = path.join(__dirname, '../blockchain-data-test/nodeB/wallets');
  CONFIG.CHAIN_STATE_FILE = path.join(__dirname, '../blockchain-data-test/nodeB/chain-state.json');

  const blockchainB = new Blockchain();
  await blockchainB.initialize();

  // إعادة المسارات الأصلية
  CONFIG.BLOCKS_DIR = originalBlocksDir;
  CONFIG.WALLETS_DIR = originalWalletsDir;
  CONFIG.CHAIN_STATE_FILE = originalChainState;

  await test('Both nodes have genesis block', async () => {
    assert(blockchainA.chain.length === 1, 'Node A should have 1 block');
    assert(blockchainB.chain.length === 1, 'Node B should have 1 block');
    console.log(`     Node A: ${blockchainA.chain.length} block(s)`);
    console.log(`     Node B: ${blockchainB.chain.length} block(s)`);
  });

  // =========================================
  console.log('\n📌 Test 2: Start P2P Nodes');
  console.log('─'.repeat(50));
  // =========================================

  const originalPort = CONFIG.P2P.PORT;
  const originalNodeId = CONFIG.P2P.NODE_ID;
  const originalPeers = CONFIG.P2P.INITIAL_PEERS;

  // Node A on port 6001
  CONFIG.P2P.PORT = 6001;
  CONFIG.P2P.NODE_ID = 'NODE-A-MANAGEMENT';
  CONFIG.P2P.INITIAL_PEERS = [];

  const p2pA = new P2PNode(blockchainA);
  blockchainA.p2pNode = p2pA;

  // Node B on port 6002, connected to Node A
  CONFIG.P2P.PORT = 6002;
  CONFIG.P2P.NODE_ID = 'NODE-B-DISTRIBUTOR';
  CONFIG.P2P.INITIAL_PEERS = ['ws://localhost:6001'];

  const p2pB = new P2PNode(blockchainB);
  blockchainB.p2pNode = p2pB;

  await test('Start Node A (Management)', async () => {
    p2pA.start();
    await sleep(500);
    assert(p2pA.server, 'Node A server should be running');
    console.log(`     Node A listening on port 6001`);
  });

  await test('Start Node B (Distributor) and connect to Node A', async () => {
    p2pB.start();
    await sleep(2000); // انتظار الاتصال والمصافحة
    assert(p2pB.peers.size > 0 || p2pA.peers.size > 0, 'Nodes should be connected');
    console.log(`     Node A peers: ${p2pA.peers.size}`);
    console.log(`     Node B peers: ${p2pB.peers.size}`);
  });

  await test('Verify handshake completed', async () => {
    const statusA = p2pA.getNetworkStatus();
    const statusB = p2pB.getNetworkStatus();
    console.log(`     Node A: ${statusA.connectedPeers} connected peer(s)`);
    console.log(`     Node B: ${statusB.connectedPeers} connected peer(s)`);
    assert(statusA.connectedPeers >= 1 || statusB.connectedPeers >= 1, 'At least one connection should exist');
  });

  // =========================================
  console.log('\n📌 Test 3: Block Broadcasting');
  console.log('─'.repeat(50));
  // =========================================

  await test('Mine block on Node A and verify broadcast to Node B', async () => {
    // إضافة معاملة وتعدين على Node A
    const result = await blockchainA.addBlockchainRecord('ORDER_CREATED', 'ORD-P2P-001', {
      orderNumber: 'ORD-P2P-001',
      distributorId: 'D001',
      totalAmount: 25000,
    });

    assert(result.success, 'Block should be mined on Node A');
    console.log(`     Node A mined Block #${result.block.index}`);

    // انتظار البث
    await sleep(1500);

    console.log(`     Node A chain: ${blockchainA.chain.length} blocks`);
    console.log(`     Node B chain: ${blockchainB.chain.length} blocks`);

    // Node B يجب أن يكون استلم البلوك
    assert(blockchainB.chain.length >= 2, `Node B should have received the block (has ${blockchainB.chain.length})`);
  });

  await test('Mine another block and verify sync', async () => {
    const result = await blockchainA.addBlockchainRecord('ORDER_CONFIRMED', 'ORD-P2P-001', {
      orderNumber: 'ORD-P2P-001',
    });

    assert(result.success, 'Second block should be mined');
    await sleep(1500);

    console.log(`     Node A chain: ${blockchainA.chain.length} blocks`);
    console.log(`     Node B chain: ${blockchainB.chain.length} blocks`);
    assert(blockchainB.chain.length >= 3, `Node B should have 3+ blocks (has ${blockchainB.chain.length})`);
  });

  await test('Both chains are identical', async () => {
    const chainA = blockchainA.exportChain();
    const chainB = blockchainB.exportChain();

    assert(chainA.length === chainB.length, `Chain lengths should match: A=${chainA.length}, B=${chainB.length}`);

    for (let i = 0; i < chainA.length; i++) {
      assert(chainA[i].hash === chainB[i].hash, `Block #${i} hashes should match`);
    }
    console.log(`     Both chains identical: ${chainA.length} blocks`);
  });

  // =========================================
  console.log('\n📌 Test 4: Network Status');
  console.log('─'.repeat(50));
  // =========================================

  await test('Get network status from both nodes', async () => {
    const statusA = p2pA.getNetworkStatus();
    const statusB = p2pB.getNetworkStatus();

    console.log(`     Node A: ID=${statusA.nodeId}, peers=${statusA.connectedPeers}, chain=${statusA.chainLength}`);
    console.log(`     Node B: ID=${statusB.nodeId}, peers=${statusB.connectedPeers}, chain=${statusB.chainLength}`);

    assert(statusA.nodeId === 'NODE-A-MANAGEMENT', 'Node A ID should match');
    assert(statusB.nodeId === 'NODE-B-DISTRIBUTOR', 'Node B ID should match');
  });

  // =========================================
  // Cleanup
  // =========================================
  console.log('\n🧹 Cleaning up...');

  p2pA.stop();
  p2pB.stop();

  // إعادة الإعدادات الأصلية
  CONFIG.P2P.PORT = originalPort;
  CONFIG.P2P.NODE_ID = originalNodeId;
  CONFIG.P2P.INITIAL_PEERS = originalPeers;

  // حذف بيانات الاختبار
  const fs = require('fs');
  try {
    fs.rmSync(path.join(__dirname, '../blockchain-data-test'), { recursive: true, force: true });
    console.log('   Cleaned test data');
  } catch (e) { /* OK */ }

  // =========================================
  // Summary
  // =========================================
  console.log('\n' + '═'.repeat(60));
  console.log(`  📊 Results: ${passed} passed, ${failed} failed`);
  if (failed === 0) {
    console.log('  🎉 All P2P tests PASSED! Network is working correctly.');
  } else {
    console.log('  ⚠️ Some tests failed. Please review.');
  }
  console.log('═'.repeat(60));

  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Test suite error:', err);
  process.exit(1);
});
