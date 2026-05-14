# mim-test — Smoke-test the running dev-agent

Usage: `/mim-test [message]`

Run the three standard smoke tests against the deployed dev-agent: health check, non-streaming chat completion, and SSE-streaming chat completion. All requests go to the local mimOE instance at `http://localhost:8083/api/dev-agent/v1`.

`message` is the chat message to send in steps 2 and 3 (default: `hi`).

---

## Steps

Follow these steps in order.

### 1. Resolve the test message

If `$ARGUMENTS` is non-empty, use it as the message. Otherwise use `hi`. Call this `MSG`.

### 2. Health check

Run:
```bash
curl -s http://localhost:8083/api/dev-agent/v1/health
```

If the response is not valid JSON or `curl` fails, tell the user that mimOE is not running and suggest running `/mim-deploy` first, then stop.

Show the raw JSON response.

### 3. Non-streaming chat completion

Run:
```bash
curl -s -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"$MSG\"}]}"
```

Extract and display the assistant's reply text from `.choices[0].message.content`. Show the full JSON response below it.

### 4. Streaming chat completion (SSE)

Run:
```bash
curl -N -s -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d "{\"messages\":[{\"role\":\"user\",\"content\":\"$MSG\"}],\"stream\":true}"
```

Show the raw SSE output (`data: {...}` lines). After the output, summarise how many `data:` chunks arrived and whether the stream ended with `data: [DONE]`.
