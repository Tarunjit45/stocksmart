const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const mongoose = require('mongoose');
const { MongoBinary } = require('mongodb-memory-server');

async function startLocalReplicaSet() {
  const dbPath = path.join(os.homedir(), '.stocksmart-mongodb');
  fs.mkdirSync(dbPath, { recursive: true });

  const binaryPath = await MongoBinary.getPath();
  console.log(`Starting local mongod (${binaryPath}) at ${dbPath}...`);

  const child = spawn(
    binaryPath,
    ['--port', '27017', '--bind_ip', '127.0.0.1', '--dbpath', dbPath, '--replSet', 'rs0'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  child.on('exit', (code) => {
    console.log(`mongod exited with code ${code}`);
    process.exit(code ?? 0);
  });

  // Wait until port 27017 accepts connections, then ensure rs0 is initiated
  for (let i = 0; i < 30; i += 1) {
    try {
      const conn = await mongoose.createConnection('mongodb://127.0.0.1:27017/admin?directConnection=true').asPromise();
      const admin = conn.db.admin();
      try {
        await admin.command({ replSetGetStatus: 1 });
        console.log('Replica set rs0 already initialized.');
      } catch {
        await admin.command({
          replSetInitiate: {
            _id: 'rs0',
            members: [{ _id: 0, host: '127.0.0.1:27017' }],
          },
        });
        console.log('Replica set rs0 initialized.');
      }
      await conn.close();
      console.log('Local MongoDB replica set ready on mongodb://127.0.0.1:27017/stocksmart?replicaSet=rs0');
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  const shutdown = () => {
    child.kill('SIGINT');
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startLocalReplicaSet().catch((err) => {
  console.error('Failed to start local MongoDB:', err);
  process.exit(1);
});
