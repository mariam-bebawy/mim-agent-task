require('dotenv').config();
const express = require('express');
const { randomUUID } = require('crypto');
const { init, run, complete } = require('./agent');
const { getSession, resetSession } = require('./sessions');
const { validateChat, errorHandler } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', model: process.env.MIMOE_MODEL || 'smollm2-360m' });
});

app.post('/chat', validateChat, async (req, res, next) => {
  try {
    const { message, session_id } = req.body;
    const id = session_id || randomUUID();
    const history = getSession(id);
    const reply = await run(message.trim(), history);
    res.json({ reply, session_id: id });
  } catch (err) {
    next(err);
  }
});

app.post('/chat/completions', async (req, res, next) => {
  try {
    const { messages } = req.body;
    const completion = await complete(messages || []);
    res.json(completion);
  } catch (err) {
    next(err);
  }
});

app.delete('/sessions/:id', (req, res) => {
  resetSession(req.params.id);
  res.json({ status: 'ok', session_id: req.params.id });
});

app.use(errorHandler);

async function start() {
  await init();
  app.listen(PORT, () => console.log(`[server] Listening on port ${PORT}`));
}

start().catch((err) => { console.error(err); process.exit(1); });
