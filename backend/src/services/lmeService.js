// =============================================================
// LME Service
// In production: replace simulatePriceFluctuation with real API call
// AWS: schedule via EventBridge + Lambda, or run inline here
// =============================================================

const { prisma } = require('../config/prisma');
const { broadcast } = require('../ws/wsServer');

// In-memory price cache (refreshed by poller)
let _currentPrices = {
  copper:   8.45,
  brass:    6.75,
  steel:    3.18,
  aluminum: 2.45,
};

let _lastUpdated = new Date();

/**
 * Get current in-memory prices (zero latency for recalculation)
 */
const getCurrentPrices = () => ({ ..._currentPrices });

/**
 * Simulate realistic LME price fluctuation
 * Replace body with real API call (e.g. quandl, metals-api, lme.com)
 */
const fetchLivePrices = async () => {
  if (process.env.LME_API_KEY && process.env.LME_API_URL) {
    // --- REAL API INTEGRATION POINT ---
    // const res = await fetch(`${process.env.LME_API_URL}?key=${process.env.LME_API_KEY}`);
    // const data = await res.json();
    // return { copper: data.XCU, brass: data.XBR, steel: data.STL, aluminum: data.XAL };
  }

  // Simulation: ±0.3% random walk per tick
  const fluctuate = (base, volatility = 0.003) => {
    const change = (Math.random() - 0.49) * volatility;
    return Math.max(0.5, parseFloat((base * (1 + change)).toFixed(4)));
  };

  return {
    copper:   fluctuate(_currentPrices.copper,   0.004),
    brass:    fluctuate(_currentPrices.brass,    0.003),
    steel:    fluctuate(_currentPrices.steel,    0.002),
    aluminum: fluctuate(_currentPrices.aluminum, 0.003),
  };
};

/**
 * Main poll function — runs on interval
 */
const pollPrices = async () => {
  try {
    const newPrices = await fetchLivePrices();
    const prev = { ..._currentPrices };

    _currentPrices = newPrices;
    _lastUpdated   = new Date();

    // Persist snapshot to DB (for history charts)
    await prisma.lmePriceSnapshot.create({
      data: {
        copper:   newPrices.copper,
        brass:    newPrices.brass,
        steel:    newPrices.steel,
        aluminum: newPrices.aluminum,
        source:   process.env.LME_API_KEY ? 'lme_api' : 'simulated',
        fetchedAt: _lastUpdated,
      },
    });

    // Calculate change percentages
    const changes = {};
    for (const metal of Object.keys(newPrices)) {
      const diff = newPrices[metal] - prev[metal];
      changes[metal] = {
        price:  newPrices[metal],
        prev:   prev[metal],
        change: parseFloat(((diff / prev[metal]) * 100).toFixed(3)),
      };
    }

    // Broadcast via WebSocket to all connected clients
    broadcast({
      type:        'LME_PRICE_UPDATE',
      prices:      newPrices,
      changes,
      lastUpdated: _lastUpdated.toISOString(),
    });

  } catch (err) {
    console.error('[LME Poller] Error:', err.message);
  }
};

/**
 * Start polling — called from server.js
 * Interval: 15s in dev, 60s in production
 */
const startLMEPoller = () => {
  const interval = process.env.NODE_ENV === 'production' ? 60000 : 15000;
  console.log(`📈 LME poller started (interval: ${interval / 1000}s)`);

  // Initial fetch
  pollPrices();

  // Recurring
  setInterval(pollPrices, interval);
};

module.exports = { getCurrentPrices, startLMEPoller, pollPrices };
