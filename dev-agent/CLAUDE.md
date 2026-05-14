# dev-agent

Travel assistant AI agent using the local mimOE OpenAI-compatible inference endpoint.

## Stack
- **Runtime**: mimOE Duktape JS sandbox (native mimOE agent — no Express or OpenAI SDK)
- **Entry point**: `src/mimoe-agent.js` — plain ES5, uses `mimikModule.exports` and `context.http`
- **Inference**: mimOE AI Foundation — OpenAI-compatible API at `/mimik-ai/openai/v1`
- **Model**: `smollm2-360m` (configured via `INFERENCE_MODEL` container env var)

## Architecture note
mimOE's JS containers run in Duktape (an ES5 sandbox), not Node.js. The agent is a single
plain-JS file (`src/mimoe-agent.js`) that exposes `mimikModule.exports(context, req, res)`.
webpack/Express/OpenAI SDK are NOT used in the deployed image.

The `src/` Node.js files (`index.js`, `agent.js`, etc.) are only for local testing via `npm start`.

## Commands
```bash
npm install    # install local-test dependencies
npm start      # run locally against mimOE (Node.js, port 3000)
```

## Deploying to mimOE Studio
The live image is at `~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js`.

To redeploy after editing `src/mimoe-agent.js`:
```bash
cp src/mimoe-agent.js ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js
SIZE=$(wc -c < ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | tr -d ' ')
SHA=$(shasum -a 256 ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | awk '{print $1}')
python3 -c "
import json
path = '$HOME/.mimoe/.edge/.edge-mcm/images/api-dev-agent/image.json'
d = json.load(open(path))
d['digest'] = 'sha256:$SHA'; d['size'] = $SIZE
json.dump(d, open(path,'w'), indent=2)
"
# Then restart mimOE (Studio will re-read the image from disk)
kill -TERM \$(pgrep -f 'mimoe --work-dir') && sleep 3
~/.mimoe/bin/mimoe --work-dir ~/.mimoe &
```

## Container config
- **Container ID**: `api-dev-agent` (visible in Studio agents panel as "dev-agent")
- **API base path**: `http://localhost:8083/api/dev-agent/v1`
- **Key env vars** (in `~/.mimoe/.edge/.edge-mcm/containers/api-dev-agent/config.json`):
  - `USER2AGENT_API=openai` — makes the agent visible in Studio's agents panel
  - `INFERENCE_API_KEY=1234`
  - `INFERENCE_MODEL=smollm2-360m`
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

curl -X POST http://localhost:8083/api/dev-agent/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Plan a 5-day trip to Tokyo"}'

curl -N -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}],"stream":true}'
```
