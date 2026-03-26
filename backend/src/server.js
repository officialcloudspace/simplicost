// =============================================================
// SIMPLICOST — Express Server
// =============================================================

require('dotenv').config();
const http = require('http');
const app = require('./app');
const { initWebSocket } = require('./ws/wsServer');
const { prisma } = require('./config/prisma');
const { startLMEPoller } = require('./services/lmeService');

const PORT = process.env.PORT || 5000;

// Create HTTP server (needed for WebSocket upgrade)
const server = http.createServer(app);

// Attach WebSocket server
initWebSocket(server);

// Start LME price poller (broadcasts via WS)
startLMEPoller();

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`\n${signal} received — shutting down gracefully`);
  server.close(async () => {
    await prisma.$disconnect();
    console.log('✅ Database disconnected');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

// Handle unhandled rejections
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  shutdown('unhandledRejection');
});

server.listen(PORT, () => {
  console.log(`\n🚀 SimpliCost API running on port ${PORT}`);
  console.log(`   Mode: ${process.env.NODE_ENV}`);
  console.log(`   DB:   ${process.env.DATABASE_URL?.split('@')[1] || 'connected'}\n`);
});
