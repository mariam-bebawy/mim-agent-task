/*
 * dev-agent — native mimOE Duktape runtime agent
 *
 * Entry point: mimikModule.exports(context, req, res)
 * mimOE calls this function for every inbound HTTP request.
 */

'use strict';

var sessions = {};

function uuid() {
  var r = '';
  var chars = '0123456789abcdef';
  for (var i = 0; i < 32; i++) {
    r += chars[Math.floor(Math.random() * 16)];
    if (i === 7 || i === 11 || i === 15 || i === 19) r += '-';
  }
  return r;
}

function getHistory(sessionId) {
  if (!sessions[sessionId]) {
    sessions[sessionId] = [];
  }
  return sessions[sessionId];
}

function jsonRes(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function callInference(context, messages, callback) {
  var apiKey = context.env['INFERENCE_API_KEY'] || '1234';
  var model = context.env['INFERENCE_MODEL'] || 'smollm2-360m';
  var port = context.info.httpPort;
  var url = 'http://127.0.0.1:' + port + '/mimik-ai/openai/v1/chat/completions';

  var payload = JSON.stringify({
    model: model,
    messages: messages
  });

  context.http.request({
    url: url,
    type: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    data: payload,
    success: function(resp) {
      try {
        // context.http.request success callback receives the body directly
        // (string, already-parsed object, or wrapper with .body/.content)
        var raw = resp;
        if (resp && typeof resp === 'object') {
          raw = resp.body || resp.content || resp.data || resp;
        }
        var parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        var content = parsed.choices && parsed.choices[0] && parsed.choices[0].message
          ? parsed.choices[0].message.content
          : '';
        callback(null, content || 'No response');
      } catch (e) {
        callback(new Error('Parse error: ' + e.message + ' raw: ' + JSON.stringify(resp)));
      }
    },
    error: function(err) {
      callback(new Error('Inference error: ' + JSON.stringify(err)));
    }
  });
}

mimikModule.exports = function(context, req, res) {
  var method = req.method || 'GET';
  var url = req.url || '/';

  // Strip query string for routing
  var path = url.split('?')[0];

  if (method === 'GET' && path === '/health') {
    jsonRes(res, 200, {
      status: 'ok',
      model: context.env['INFERENCE_MODEL'] || 'smollm2-360m'
    });
    return;
  }

  if (method === 'POST' && path === '/chat') {
    var body;
    try {
      body = JSON.parse(req.body || '{}');
    } catch (e) {
      jsonRes(res, 400, { error: 'Invalid JSON' });
      return;
    }

    var message = body.message;
    if (!message || typeof message !== 'string' || !message.trim()) {
      jsonRes(res, 400, { error: 'message is required' });
      return;
    }

    var sessionId = body.session_id || uuid();
    var history = getHistory(sessionId);

    history.push({ role: 'user', content: message.trim() });

    callInference(context, history, function(err, reply) {
      if (err) {
        jsonRes(res, 502, { error: err.message });
        return;
      }
      history.push({ role: 'assistant', content: reply });
      jsonRes(res, 200, { reply: reply, session_id: sessionId });
    });
    return;
  }

  if (method === 'DELETE' && path.indexOf('/sessions/') === 0) {
    var sid = path.slice('/sessions/'.length);
    delete sessions[sid];
    jsonRes(res, 200, { status: 'ok', session_id: sid });
    return;
  }

  if (method === 'POST' && path === '/chat/completions') {
    var body2;
    try {
      body2 = JSON.parse(req.body || '{}');
    } catch (e) {
      jsonRes(res, 400, { error: 'Invalid JSON' });
      return;
    }

    var useStream = body2.stream === true;
    var messages = body2.messages || [];
    callInference(context, messages, function(err, reply) {
      if (err) {
        jsonRes(res, 502, { error: err.message });
        return;
      }
      var id = 'chatcmpl-' + uuid();
      var created = Math.floor(Date.now() / 1000);
      var model = context.env['INFERENCE_MODEL'] || 'smollm2-360m';
      if (useStream) {
        var chunk = JSON.stringify({
          id: id, object: 'chat.completion.chunk', created: created, model: model,
          choices: [{ index: 0, delta: { role: 'assistant', content: reply }, finish_reason: null }]
        });
        var done = JSON.stringify({
          id: id, object: 'chat.completion.chunk', created: created, model: model,
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }]
        });
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.end('data: ' + chunk + '\n\ndata: ' + done + '\n\ndata: [DONE]\n\n');
      } else {
        jsonRes(res, 200, {
          id: id, object: 'chat.completion', created: created, model: model,
          choices: [{ index: 0, message: { role: 'assistant', content: reply }, finish_reason: 'stop' }]
        });
      }
    });
    return;
  }

  jsonRes(res, 404, { code: 404, message: 'Not Found' });
};
