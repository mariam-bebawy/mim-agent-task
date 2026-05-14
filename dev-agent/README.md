# dev-agent – Travel Assistant AI

A travel planning assistant that runs entirely on-device using the mimOE platform. The agent leverages the local `smollm2-360m` model and integrates seamlessly with mimOE Studio's chat interface.

## What is dev-agent?

**dev-agent** is a demonstration of building AI agents for edge deployment. It shows two sides of the same agent:

1. **Local Development** — Node.js + Express + OpenAI SDK for rapid testing and iteration
2. **On-Device Deployment** — Native ES5 JavaScript running in mimOE's Duktape sandbox with zero external dependencies

Both versions serve the same chat API and conversation history, but the deployed version runs in a lightweight sandboxed container on your edge device, not in a Node.js runtime.

---

## Prerequisites & Downloads

Before you begin, you'll need to install:

### 1. **Node.js** (for local development)
   - Download from [nodejs.org](https://nodejs.org/) — v16 or later recommended
   - Verify: `node --version && npm --version`

### 2. **mimOE** (for testing & deployment)
   - Download from [developer.mimik.com](https://developer.mimik.com)
   - Extract to your system and follow the installation guide
   - Verify: `~/.mimoe/bin/mimoe --version`

### 3. **This Repository**
   ```bash
   cd /Users/mbebawy/Development/mimik-ai/new-project/dev-agent
   ```

---

## Getting Started – Local Development

### Step 1: Install Dependencies

```bash
npm install
```

This installs the local dev tools: Express (web server), OpenAI SDK (for inference calls), and webpack (for building the deployed image).

### Step 2: Ensure mimOE is Running

The local agent talks to the mimOE inference endpoint on `localhost:8083`. Start mimOE in another terminal:

```bash
~/.mimoe/bin/mimoe --work-dir ~/.mimoe
```

Once it starts, you'll see the mimOE Studio web UI at `http://localhost:3100`. The inference model (`smollm2-360m`) should load automatically.

### Step 3: Start the Local Dev Server

```bash
npm start
```

This launches an Express server on `http://localhost:3000` that mirrors the deployed agent's API.

### Step 4: Test It

In a new terminal:

```bash
# Health check
curl http://localhost:3000/health

# Send a chat message
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Plan a 5-day trip to Tokyo"}'

# Streaming (Studio-style)
curl -N -X POST http://localhost:3000/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}],"stream":true}'
```

The agent will stream back a travel planning response.

---

## How the Agent is Created

### Architecture Overview

The agent is a **dual-mode system**:

```
┌─────────────────────────────────────────────────────┐
│              dev-agent Project                       │
├─────────────────────────────────────────────────────┤
│                                                      │
│  Local Dev (Node.js)        →   Deployed (Duktape) │
│  ├─ src/index.js (Express)      └─ src/mimoe-agent.js (ES5) │
│  ├─ src/agent.js (OpenAI SDK)   └─ Duktape sandbox │
│  └─ src/tools.js (schemas)      └─ mimOE runtime   │
│                                                      │
│  Test & iterate on localhost:3000                   │
│  Deploy to mimOE Studio on port 8083                │
│                                                      │
└─────────────────────────────────────────────────────┘
```

### Key Components

**`src/index.js`** — Express server entry point (local dev only)
- Mounts `/health`, `/chat`, and `/chat/completions` endpoints
- Routes to `src/agent.js` for inference logic
- Uses the local mimOE inference endpoint at `http://127.0.0.1:8083/mimik-ai/openai/v1`

**`src/agent.js`** — Inference logic using OpenAI SDK
- System prompt for the travel assistant personality
- Calls `context.http.request` to reach the local LLM
- Handles streaming and non-streaming responses

**`src/tools.js`** — Tool schemas for the agent
- JSON schemas for any tools the agent can invoke (e.g., flight search, hotel booking)
- Currently demonstrative; tools are executed server-side

**`src/mimoe-agent.js`** — Deployed agent (plain ES5, no external libraries)
- Single file that mimOE's Duktape sandbox executes
- Mirrors the Express API but with native HTTP handling
- No webpack, no dependencies — just raw ES5 to ensure Duktape compatibility

### Why Two Versions?

mimOE's JS containers run **Duktape**, a lightweight ES5 engine optimized for edge devices. It does **not** support:
- ES6+ syntax (arrow functions, template literals, destructuring)
- Node.js modules or npm packages
- webpack's bundled format (ES6 shorthand methods break)

The local Express server lets you use modern JavaScript and the OpenAI SDK for rapid development. The deployed `src/mimoe-agent.js` is manually written in ES5 to run in the Duktape sandbox without any build step or transpilation.

---

## How the Agent is Deployed

### Deployment Workflow

Once you've tested locally and are happy with the agent's behavior:

#### 1. **Update the Deployed Agent**

Edit `src/mimoe-agent.js` with any changes. This is the file that runs in mimOE's Duktape sandbox.

#### 2. **Copy to mimOE's Image Directory**

```bash
cp src/mimoe-agent.js ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js
```

#### 3. **Compute Hash & Size (for integrity)**

```bash
SIZE=$(wc -c < ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | tr -d ' ')
SHA=$(shasum -a 256 ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | awk '{print $1}')
python3 -c "
import json, os
path = os.path.expanduser('~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/image.json')
d = json.load(open(path))
d['digest'] = 'sha256:$SHA'; d['size'] = $SIZE
json.dump(d, open(path,'w'), indent=2)
"
```

#### 4. **Restart mimOE**

mimOE will re-read the updated image and hot-reload it:

```bash
kill -TERM $(pgrep -f 'mimoe --work-dir') && sleep 3
~/.mimoe/bin/mimoe --work-dir ~/.mimoe &
```

### Accessing the Deployed Agent

Once mimOE restarts, the agent is live:

- **Base URL**: `http://localhost:8083/api/dev-agent/v1`
- **Studio Panel**: Visible as "dev-agent" in the agents list
- **Same API**: Use the same curl commands as local testing, just change the port from 3000 to 8083

### Full Deployment Example

The `/mim-deploy` Claude Code command automates this entire sequence:

```bash
/mim-deploy
```

To run the steps manually instead:

```bash
# Edit the agent
vim src/mimoe-agent.js

# Copy to mimOE
cp src/mimoe-agent.js ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js

# Update metadata
SIZE=$(wc -c < ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | tr -d ' ')
SHA=$(shasum -a 256 ~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/index.js | awk '{print $1}')
python3 -c "
import json, os
path = os.path.expanduser('~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/image.json')
d = json.load(open(path))
d['digest'] = 'sha256:\$SHA'; d['size'] = \$SIZE
json.dump(d, open(path,'w'), indent=2)
"

# Restart
kill -TERM \$(pgrep -f 'mimoe --work-dir') && sleep 3
~/.mimoe/bin/mimoe --work-dir ~/.mimoe &

# Test the deployment
curl http://localhost:8083/api/dev-agent/v1/health
```

---

## API Reference

Both the local dev server (`localhost:3000`) and deployed agent (`localhost:8083/api/dev-agent/v1`) expose the same endpoints:

| Method | Path | Description | Example |
|--------|------|-------------|---------|
| `GET` | `/health` | Returns `{ status, model }` | `curl http://localhost:3000/health` |
| `POST` | `/chat` | Send a message, get a reply | `curl -X POST http://localhost:3000/chat -d '{"message":"Plan a trip"}'` |
| `POST` | `/chat/completions` | OpenAI-compatible format with streaming | `curl -N -X POST http://localhost:3000/chat/completions -d '{"messages":[...], "stream":true}'` |
| `DELETE` | `/sessions/:id` | Clear conversation history | `curl -X DELETE http://localhost:3000/sessions/abc123` |

---

## Claude Code Commands

These slash commands automate the most repetitive dev-agent tasks:

| Command | What it does |
|---------|-------------|
| `/mim-deploy` | Copy `src/mimoe-agent.js` to mimOE, recompute digest, restart, health-check |
| `/mim-test [message]` | Run health + non-streaming + SSE smoke tests against the deployed agent |
| `/mim-add-tool <name>` | Add a tool to `tools.js`, `agent.js`, and the ES5 `mimoe-agent.js` mirror |
| `/mim-get-config` | Display container environment variables as YAML |

---

## Directory Structure

```
dev-agent/
├── src/
│   ├── index.js              # Express server (local dev)
│   ├── agent.js              # Inference logic (OpenAI SDK)
│   ├── tools.js              # Tool schemas
│   ├── middleware.js         # Express middleware
│   ├── sessions.js           # Session management
│   └── mimoe-agent.js        # ← Deployed agent (plain ES5)
├── build/                    # Webpack output (if built)
├── scripts/
│   ├── build-image.js        # Build helper
│   └── package.sh            # Packaging script
├── webpack.config.js         # Bundler config
├── package.json              # npm dependencies
└── README.md                 # This file
```

---

## Troubleshooting

### "Cannot connect to mimOE inference"
- Ensure mimOE is running: `pgrep -f 'mimoe --work-dir'`
- Check that the inference model is loaded in Studio at `http://localhost:3100`

### "Port 3000 already in use"
- Local dev server failed to start. Check: `lsof -i :3000` and kill the process

### "Duktape syntax error" after deploying
- `src/mimoe-agent.js` must be strict ES5. No arrow functions, `const`/`let`, template literals, or destructuring.

### Agent not appearing in Studio
- Ensure `USER2AGENT_API=openai` is set in the container config at `~/.mimoe/.edge/.edge-mcm/containers/api-dev-agent/config.json`
- Restart mimOE after changing config

---

## Learning More

- **mimik Developer Docs**: https://developer.mimik.com
- **mimOE Architecture**: See `../CLAUDE.md` for detailed architecture notes
- **Duktape ES5 Reference**: https://duktape.org/ (note: ES5 only, no ES6+)
