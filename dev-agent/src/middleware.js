function validateChat(req, res, next) {
  const { message } = req.body;
  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'message must be a non-empty string' });
  }
  next();
}

function errorHandler(err, req, res, next) {
  console.error('[error]', err.message);
  res.status(500).json({ error: err.message || 'Internal server error' });
}

module.exports = { validateChat, errorHandler };
