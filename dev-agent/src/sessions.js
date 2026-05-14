const TTL_MS = 30 * 60 * 1000;

const store = new Map();

function getSession(id) {
  if (!store.has(id)) {
    store.set(id, { history: [], lastUsed: Date.now() });
  }
  const session = store.get(id);
  session.lastUsed = Date.now();
  return session.history;
}

function resetSession(id) {
  store.delete(id);
}

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of store) {
    if (now - session.lastUsed > TTL_MS) store.delete(id);
  }
}, 5 * 60 * 1000);

module.exports = { getSession, resetSession };
