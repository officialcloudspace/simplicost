// =============================================================
// useWebSocket — manages WS connection, LME updates, presence
// =============================================================

import { useEffect, useRef, useCallback, useState } from 'react';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000/ws';

export const useWebSocket = ({ orgId, onLMEUpdate, onPartUpdated, onPresenceUpdate } = {}) => {
  const wsRef       = useRef(null);
  const reconnectRef= useRef(null);
  const [connected, setConnected] = useState(false);
  const [retries,   setRetries]   = useState(0);

  const connect = useCallback(() => {
    const token = localStorage.getItem('accessToken');
    if (!token || !orgId) return;

    const url = `${WS_URL}?token=${token}&orgId=${orgId}`;
    const ws  = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setRetries(0);
      clearTimeout(reconnectRef.current);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        switch (msg.type) {
          case 'LME_PRICE_UPDATE':
            onLMEUpdate?.(msg);
            break;
          case 'PART_UPDATED':
            onPartUpdated?.(msg);
            break;
          case 'PRESENCE_UPDATE':
            onPresenceUpdate?.(msg);
            break;
          default:
            break;
        }
      } catch {}
    };

    ws.onclose = (e) => {
      setConnected(false);
      // Reconnect with exponential backoff (max 30s)
      if (e.code !== 4001) { // don't reconnect on auth failure
        const delay = Math.min(1000 * 2 ** retries, 30000);
        reconnectRef.current = setTimeout(() => {
          setRetries(r => r + 1);
          connect();
        }, delay);
      }
    };

    ws.onerror = () => ws.close();
  }, [orgId, retries, onLMEUpdate, onPartUpdated, onPresenceUpdate]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectRef.current);
      wsRef.current?.close(1000, 'Component unmounted');
    };
  }, [orgId]);

  const send = useCallback((data) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const joinPart  = useCallback((partId) => send({ type: 'JOIN_PART',  partId }), [send]);
  const leavePart = useCallback((partId) => send({ type: 'LEAVE_PART', partId }), [send]);
  const notifyPartUpdated = useCallback((partId, change) => send({ type: 'PART_UPDATED', partId, change }), [send]);

  return { connected, send, joinPart, leavePart, notifyPartUpdated };
};
