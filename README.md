# mimOE AI Agents – Build with Claude Code

A workspace for building and deploying AI agents on the [mimOE](https://developer.mimik.com) edge computing platform using Claude Code. These agents run entirely on-device without requiring cloud infrastructure or external API calls.

## What is mimOE?

**mimOE** (mimik Operating Environment) is an edge computing platform that lets you:
- Run AI models locally on edge devices (phones, IoT, servers)
- Deploy containerized agents without cloud dependencies
- Access the mimOE AI Foundation for local model inference
- Build and test with mimOE Studio (web-based development environment)

This repository contains **dev-agent**, a production-ready AI agent for edge deployment.

---

## Dev Loop

The core workflow for working on dev-agent:

### 1. Edit the Agent

Make changes to `dev-agent/src/mimoe-agent.js` (deployed Duktape ES5 agent).

For local iteration before deploying, run the Node.js dev server:

```bash
cd dev-agent
npm install   # first time only
npm start     # Express server on localhost:3000
```

### 2. Deploy to mimOE

Use `/mim-deploy` to copy the updated agent, recompute the image digest, and restart mimOE:

```bash
/mim-deploy
```

This automates the full deployment sequence — no manual copy/hash/restart commands needed.

### 3. Smoke Test the Deployed Agent

Use `/mim-test` to run health check + streaming and non-streaming chat completions:

```bash
/mim-test
```

Pass a custom message as an argument:

```bash
/mim-test Plan a 5-day trip to Tokyo
```

### 4. Add a New Tool

Use `/mim-add-tool` to add a function-calling tool across all three files that need updating:

```bash
/mim-add-tool find_hotel
```

This guides you through adding the schema, handler, system prompt update, and ES5 mirror.

### 5. View Container Configuration

Use `/mim-get-config` to display the current mimOE container environment variables:

```bash
/mim-get-config
```

---

## Available Claude Code Commands

| Command | Purpose |
|---------|---------|
| `/mim-deploy` | Deploy `src/mimoe-agent.js` to mimOE and restart |
| `/mim-test [message]` | Smoke test the deployed agent (health + chat + SSE) |
| `/mim-add-tool <name>` | Add a new tool across `tools.js`, `agent.js`, and `mimoe-agent.js` |
| `/mim-get-config` | Show the container's environment variables as YAML |
| `/review` | Code review before deploying |
| `/fast` | Enable fast mode (Opus) |
| `/help` | Get help with Claude Code |

---

## Understanding the Dual-Mode Architecture

Every agent follows a **dual-mode pattern**:

### Mode 1: Local Development (Node.js)
```
src/index.js (Express server)
    ↓
src/agent.js (Inference logic with OpenAI SDK)
    ↓
localhost:3000/chat/completions
    ↓
Test & iterate rapidly
```

**Use this for:**
- Rapid development and testing
- Modern JavaScript (ES6+, npm packages)
- Integration with existing Node.js tools

### Mode 2: On-Device Deployment (Duktape ES5)
```
src/mimoe-agent.js (Plain ES5, no dependencies)
    ↓
mimOE Duktape JS sandbox
    ↓
localhost:8083/api/dev-agent/v1/chat/completions
    ↓
Production edge deployment
```

**Use this for:**
- Edge device deployment
- Minimal resource usage
- No external dependencies
- Predictable performance

**Why two versions?**

mimOE's JavaScript containers run **Duktape**, a lightweight ES5 engine. It doesn't support ES6+ syntax or npm packages. So:
- Develop locally with modern JavaScript
- Mirror changes to strict ES5 for deployment
- Both expose the same API and conversation history

---

## API Reference

Both the local dev server and deployed agent expose the same endpoints:

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check: `{ status, model }` |
| `POST` | `/chat` | Simple chat: `{ message, session_id? }` → `{ reply, session_id }` |
| `POST` | `/chat/completions` | OpenAI format with streaming support |
| `DELETE` | `/sessions/:id` | Clear conversation history |

### Local dev server (port 3000)

```bash
curl http://localhost:3000/health

curl -N -X POST http://localhost:3000/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}],"stream":true}'
```

### Deployed agent (port 8083)

```bash
curl http://localhost:8083/api/dev-agent/v1/health

curl -N -X POST http://localhost:8083/api/dev-agent/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"hi"}],"stream":true}'
```

Or just run `/mim-test` — it does all of this automatically.

---

## Using the Web Interface (mimOE Studio)

### Opening Studio

```
http://localhost:3100
```

No login required for local development.

### Agents Panel

The **Agents** section in the left sidebar lists all deployed agents:

- **Green dot** → Agent is running
- **Click agent name** → Open chat interface
- **Sessions** → View conversation history

### Chat Interface Features

```
┌────────────────────────────────────┐
│  Your Agent Name                    │
├────────────────────────────────────┤
│                                     │
│  Assistant: Here's my response...   │
│  [Streaming in real-time]           │
│                                     │
│  [Clear History] [Delete Session]   │
│                                     │
├────────────────────────────────────┤
│  Type your message...               │
│  [Send →]                           │
│                                     │
└────────────────────────────────────┘
```

**Features:**
- **Streaming**: Long responses appear word-by-word
- **Session History**: All messages are preserved
- **Multi-turn**: Maintain context across multiple exchanges
- **Session Management**: Clear history or delete sessions

### Monitoring Network Activity

Open your browser's **Developer Tools** (`F12`) to inspect API calls:

1. **Network Tab** — Watch POST requests to `/chat/completions`
2. **Response Headers** — See `Content-Type: text/event-stream`
3. **Response Body** — Each line is a Server-Sent Event (SSE)

Example SSE format:
```
data: {"delta":"The","usage":{"output_tokens":1}}

data: {"delta":" capital","usage":{"output_tokens":2}}
```

---

## Common Tasks

### Add a New Tool

```bash
/mim-add-tool <tool-name>
```

This edits all three files in the correct order:
1. `src/tools.js` — JSON schema + handler
2. `src/agent.js` — system prompt update
3. `src/mimoe-agent.js` — ES5 mirror

Then deploy and verify with `/mim-deploy` and `/mim-test`.

### Change the System Prompt

Edit `dev-agent/src/agent.js` and look for `SYSTEM_PROMPT`. Test immediately with `npm start`, then deploy with `/mim-deploy` when ready.

### Enable Fast Mode for Quicker Iteration

```bash
/fast
```

This uses Claude Opus with faster output for snappier code suggestions.

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `npm start` fails | Run `npm install` first, check Node.js version (v16+) |
| Agent not in Studio | Ensure `USER2AGENT_API=openai` in config, restart mimOE |
| Streaming stalled | Check Network tab — is `/chat/completions` still open? |
| Port 3000 in use | `lsof -i :3000 \| awk 'NR>1 {print $2}' \| xargs kill -9` |
| ES5 syntax errors on deploy | Use Claude to convert: "Convert this to strict ES5" |
| mimOE not running | `~/.mimoe/bin/mimoe --work-dir ~/.mimoe &` |
| `/mim-deploy` fails | Check `~/.mimoe/.edge/.edge-mcm/images/api-dev-agent/` exists |

---

## Directory Structure

```
new-project/
├── dev-agent/                    ← Agent project
│   ├── src/
│   │   ├── mimoe-agent.js        ← Deployed agent (plain ES5) ← edit this
│   │   ├── index.js              ← Express server (local dev)
│   │   ├── agent.js              ← Inference logic + SYSTEM_PROMPT
│   │   ├── tools.js              ← Tool schemas + handlers
│   │   ├── sessions.js           ← Session management
│   │   └── middleware.js         ← Express middleware
│   ├── package.json              ← npm dependencies
│   ├── CLAUDE.md                 ← Project-specific guidance
│   └── README.md                 ← Agent-specific documentation
├── .claude/
│   └── commands/                 ← Custom Claude Code slash commands
│       ├── mim-deploy.md         ← /mim-deploy
│       ├── mim-test.md           ← /mim-test
│       ├── mim-add-tool.md       ← /mim-add-tool
│       └── mim-get-config.md     ← /mim-get-config
├── CLAUDE.md                     ← Repository guidance
└── README.md                     ← This file
```

---

## Learning Resources

- **mimik Developer Docs**: https://developer.mimik.com
- **Claude Code Help**: Use `/help` in Claude Code
- **Duktape ES5 Reference**: https://duktape.org/ (for deployed agents)
- **OpenAI API Format**: https://platform.openai.com/docs/api-reference/chat
- **Server-Sent Events (SSE)**: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events

---

## Quick Reference

```bash
# Start local dev
cd dev-agent && npm start

# Deploy to mimOE after editing mimoe-agent.js
/mim-deploy

# Smoke test the deployed agent
/mim-test

# Add a new tool
/mim-add-tool <tool-name>

# View container config
/mim-get-config

# Review code before deploying
/review

# Enable fast mode
/fast
```

---

## License

ISC
