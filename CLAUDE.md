# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A mimOE agent project: **dev-agent**, a travel assistant AI that runs entirely on-device via [mimOE](https://developer.mimik.com). It is visible in mimOE Studio's chat UI and responds via the OpenAI-compatible `/chat/completions` endpoint.

## dev-agent architecture

The deployed agent is a single plain ES5 file (`dev-agent/src/mimoe-agent.js`) that runs in mimOE's Duktape JS sandbox. No Express, no Node.js, no OpenAI SDK in the deployed image.

```
POST /chat/completions  →  parse body (messages, stream)
                        →  callInference(context, messages)
                              →  context.http.request → /mimik-ai/openai/v1/chat/completions
                        →  stream:true  → SSE response (text/event-stream)
                           stream:false → JSON response (application/json)
```

Key design points:
- **Runtime**: Duktape ES5 sandbox — strict ES5 only; no arrow functions, no `const`/`let`, no template literals.
- **Entry point**: `mimikModule.exports(context, req, res)` — called by mimOE for every inbound HTTP request.
- **Inference**: internal call to `http://127.0.0.1:{context.info.httpPort}/mimik-ai/openai/v1/chat/completions`.
- **SSE streaming**: `/chat/completions` checks `body.stream === true` and emits `data:` chunks so Studio's chat UI can render replies.
- **Studio visibility**: container env `USER2AGENT_API: "openai"` causes the agent to appear in Studio's agents panel.
- **Session history**: stored in a plain object (`sessions`) keyed by UUID, scoped to the Duktape sandbox lifetime.
- **Local dev files** (`src/index.js`, `src/agent.js`, etc.) use Node.js + OpenAI SDK and are only for `npm start` testing — they are NOT deployed.

## Commands

```bash
cd dev-agent
npm install    # install local-test dependencies
npm start      # run locally against mimOE (Node.js Express, port 3000)
```

## Deploying to mimOE Studio

After editing `src/mimoe-agent.js`:

```bash
cd dev-agent
cp src/mimoe-agent.js ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js
SIZE=$(wc -c < ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | tr -d ' ')
SHA=$(shasum -a 256 ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | awk '{print $1}')
python3 -c "
import json, os
path = os.path.expanduser('~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/image.json')
d = json.load(open(path))
d['digest'] = 'sha256:$SHA'; d['size'] = $SIZE
json.dump(d, open(path,'w'), indent=2)
"
kill -TERM $(pgrep -f 'mimoe --work-dir') && sleep 3
~/.mimoe/bin/mimoe --work-dir ~/.mimoe &
```

## Container config

- **Container ID**: `api-dev-agent`
- **API base path**: `/api/dev-agent/v1`
- **Key env vars** (`~/.mimoe/.edge/.edge-mcm/containers/api-dev-agent/config.json`):
  - `USER2AGENT_API=openai` — makes the agent appear in Studio's agents panel
  - `INFERENCE_MODEL=smollm2-360m`
  - `INFERENCE_API_KEY=1234`
  - `MCM.RUNTIME=js`

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/health` | Returns `{ status, model }` |
| `POST` | `/chat` | Body: `{ message, session_id? }` → `{ reply, session_id }` |
| `POST` | `/chat/completions` | OpenAI format — used by Studio. Supports `stream: true` (SSE). |
| `DELETE` | `/sessions/:id` | Clears conversation history |

## Quick test

```bash
curl http://localhost:8083/api/dev-agent/v1/health

# Non-streaming
curl -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Plan a 5-day trip to Tokyo"}]}'

# Streaming (as Studio calls it)
curl -N -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}],"stream":true}'
```

## Adding tools

1. Add the JSON schema to `TOOLS_SCHEMA` in `dev-agent/src/tools.js`
2. Add the handler to `TOOL_HANDLERS` in the same file — return a string
3. Update `SYSTEM_PROMPT` in `dev-agent/src/agent.js` to mention the new tool
4. Mirror the logic in `dev-agent/src/mimoe-agent.js` if tool calling is needed in the deployed Duktape agent
