const NodeCache = require('node-cache');

// Cache with 10 minute TTL by default
const cache = new NodeCache({ stdTTL: 600, checkperiod: 120 });

const cacheKeys = {
  STATS: 'dashboard_stats',
  USER_COUNT: 'total_user_count',
  REVENUE: 'total_revenue'
};

const get = (key) => cache.get(key);
const set = (key, value, ttl = 600) => cache.set(key, value, ttl);
const del = (key) => cache.del(key);
const flush = () => cache.flushAll();

module.exports = { cache, cacheKeys, get, set, del, flush };
