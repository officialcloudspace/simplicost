// =============================================================
// WebSocket Server
// Handles: LME price broadcasts + part presence tracking
// =============================================================

const { WebSocketServer, WebSocket } = require('ws');
const { verifyAccessToken } = require('../utils/jwt');
const { prisma } = require('../config/prisma');

let wss = null;

// presence[partId] = Set of { userId, userName, avatarInitials, connectedAt }
const presence = {};

// Map ws connection → { userId, orgId, partId }
const clientMeta = new WeakMap();

/**
 * Initialize WebSocket server attached to existing HTTP server
 */
const initWebSocket = (httpServer) => {
  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', async (ws, req) => {
    // --- Auth handshake ---
    const url    = new URL(req.url, `http://${req.headers.host}`);
    const token  = url.searchParams.get('token');
    const orgId  = url.searchParams.get('orgId');

    if (!token) {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Token required' }));
      return ws.close(4001, 'Unauthorized');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      ws.send(JSON.stringify({ type: 'ERROR', message: 'Invalid token' }));
      return ws.close(4001, 'Unauthorized');
    }

    // Fetch user for display name
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, name: true, avatarInitials: true },
    });

    if (!user) return ws.close(4001, 'User not found');

    // Store metadata on this connection
    clientMeta.set(ws, { userId: user.id, userName: user.name, avatarInitials: user.avatarInitials, orgId, partId: null });

    console.log(`[WS] Connected: ${user.name} (org: ${orgId})`);

    // --- Heartbeat ---
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    // --- Message handler ---
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        handleMessage(ws, msg, user, orgId);
      } catch (e) {
        console.error('[WS] Parse error:', e.message);
      }
    });

    // --- Disconnect ---
    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      if (meta?.partId) {
        leavePresence(meta.partId, meta.userId);
      }
      console.log(`[WS] Disconnected: ${user.name}`);
    });

    ws.on('error', (err) => console.error('[WS] Error:', err.message));

    // Confirm connection
    ws.send(JSON.stringify({ type: 'CONNECTED', userId: user.id, name: user.name }));
  });

  // Heartbeat interval to detect dead connections
  const heartbeatInterval = parseInt(process.env.WS_HEARTBEAT_INTERVAL) || 30000;
  setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!ws.isAlive) return ws.terminate();
      ws.isAlive = false;
      ws.ping();
    });
  }, heartbeatInterval);

  console.log('🔌 WebSocket server initialized at /ws');
};

/**
 * Handle incoming messages from client
 */
const handleMessage = (ws, msg, user, orgId) => {
  const meta = clientMeta.get(ws);

  switch (msg.type) {
    // Client joins a specific part (for presence tracking)
    case 'JOIN_PART': {
      if (meta.partId && meta.partId !== msg.partId) {
        leavePresence(meta.partId, user.id);
      }
      meta.partId = msg.partId;
      clientMeta.set(ws, meta);
      joinPresence(msg.partId, { userId: user.id, userName: user.name, avatarInitials: user.avatarInitials });

      // Send current presence to joining client
      ws.send(JSON.stringify({
        type:    'PRESENCE_UPDATE',
        partId:  msg.partId,
        viewers: getPresence(msg.partId),
      }));

      // Broadcast updated presence to all viewers of this part
      broadcastToPartViewers(orgId, msg.partId, {
        type:    'PRESENCE_UPDATE',
        partId:  msg.partId,
        viewers: getPresence(msg.partId),
      }, ws);

      break;
    }

    // Client leaves a part
    case 'LEAVE_PART': {
      if (meta.partId) {
        leavePresence(meta.partId, user.id);
        broadcastToPartViewers(orgId, meta.partId, {
          type:    'PRESENCE_UPDATE',
          partId:  meta.partId,
          viewers: getPresence(meta.partId),
        });
        meta.partId = null;
        clientMeta.set(ws, meta);
      }
      break;
    }

    // Client notifies others of a BOM/routing change
    case 'PART_UPDATED': {
      if (!meta.partId) break;
      broadcastToPartViewers(orgId, meta.partId, {
        type:      'PART_UPDATED',
        partId:    meta.partId,
        updatedBy: { userId: user.id, name: user.name },
        change:    msg.change, // e.g. { field: 'bom', action: 'add' }
      }, ws); // exclude sender
      break;
    }

    case 'PING':
      ws.send(JSON.stringify({ type: 'PONG' }));
      break;

    default:
      console.warn('[WS] Unknown message type:', msg.type);
  }
};

// ----------------------------------------------------------
// Presence helpers
// ----------------------------------------------------------

const joinPresence = (partId, userInfo) => {
  if (!presence[partId]) presence[partId] = new Map();
  presence[partId].set(userInfo.userId, { ...userInfo, joinedAt: new Date().toISOString() });
};

const leavePresence = (partId, userId) => {
  if (presence[partId]) {
    presence[partId].delete(userId);
    if (presence[partId].size === 0) delete presence[partId];
  }
};

const getPresence = (partId) => {
  if (!presence[partId]) return [];
  return Array.from(presence[partId].values());
};

// ----------------------------------------------------------
// Broadcast helpers
// ----------------------------------------------------------

/**
 * Broadcast to ALL connected clients (org-filtered)
 */
const broadcast = (data, orgId = null) => {
  if (!wss) return;
  const payload = JSON.stringify(data);

  wss.clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const meta = clientMeta.get(ws);
    // If orgId specified, only send to that org
    if (orgId && meta?.orgId !== orgId) return;
    ws.send(payload);
  });
};

/**
 * Broadcast to clients currently viewing a specific part
 */
const broadcastToPartViewers = (orgId, partId, data, excludeWs = null) => {
  if (!wss) return;
  const payload = JSON.stringify(data);

  wss.clients.forEach((ws) => {
    if (ws === excludeWs) return;
    if (ws.readyState !== WebSocket.OPEN) return;
    const meta = clientMeta.get(ws);
    if (meta?.orgId === orgId && meta?.partId === partId) {
      ws.send(payload);
    }
  });
};

/**
 * Send to a specific user
 */
const sendToUser = (userId, data) => {
  if (!wss) return;
  const payload = JSON.stringify(data);
  wss.clients.forEach((ws) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    const meta = clientMeta.get(ws);
    if (meta?.userId === userId) ws.send(payload);
  });
};

module.exports = { initWebSocket, broadcast, broadcastToPartViewers, sendToUser, getPresence };
