# mim-add-tool — Add a new tool to dev-agent

Usage: `/mim-add-tool <tool-name>`

Add a new OpenAI function-calling tool to dev-agent by editing the three files that define tool behaviour: `src/tools.js` (schema + handler), `src/agent.js` (system prompt), and `src/mimoe-agent.js` (Duktape ES5 mirror). Follow the CLAUDE.md 4-step process.

`tool-name` is the snake_case function name for the new tool (e.g. `find_hotel`). If omitted, ask the user for it before continuing.

The Duktape sandbox requires strict ES5: no `const`/`let`, no arrow functions, no template literals, no destructuring, no `class`.

---

## Steps

Follow these steps in order.

### 1. Gather tool details

Read `dev-agent/src/tools.js` and `dev-agent/src/agent.js` to understand the existing tool patterns.

If the user has not described the tool's purpose and parameters in the conversation, ask:

> What should `<tool-name>` do? Describe its parameters (name, type, required/optional, description).

Wait for the user's answer before continuing.

### 2. Add the tool schema to TOOLS_SCHEMA in tools.js

In `dev-agent/src/tools.js`, add a new entry to the `TOOLS_SCHEMA` array following the same OpenAI function-calling format as the existing tools:

```json
{
  "type": "function",
  "function": {
    "name": "<tool-name>",
    "description": "<what the tool does>",
    "parameters": {
      "type": "object",
      "properties": {
        "<param>": { "type": "<type>", "description": "<description>" }
      },
      "required": ["<required-params>"]
    }
  }
}
```

### 3. Add the handler to TOOL_HANDLERS in tools.js

In `dev-agent/src/tools.js`, add a new key to the `TOOL_HANDLERS` object. The handler receives a parsed args object and must return a string. Use the same try/catch and JSON.stringify pattern as the existing handlers.

### 4. Update SYSTEM_PROMPT in agent.js

In `dev-agent/src/agent.js`, add a sentence to `SYSTEM_PROMPT` that describes when and how to use the new tool, consistent with the existing tool descriptions.

### 5. Mirror the tool logic in mimoe-agent.js (ES5)

In `dev-agent/src/mimoe-agent.js`, add the tool to the agent's tool-handling logic. This file runs in Duktape — rewrite any ES6+ syntax from steps 2–3 as strict ES5:

- `const`/`let` → `var`
- Arrow functions `() =>` → `function()`
- Template literals `` `${x}` `` → string concatenation `'...' + x + '...'`
- Destructuring → explicit property access

Ensure the schema object, handler logic, and system prompt mention match what was added in steps 2–4.

### 6. Confirm consistency

Read all three files and verify:
- The tool name appears identically in `TOOLS_SCHEMA`, `TOOL_HANDLERS`, `SYSTEM_PROMPT`, and `mimoe-agent.js`
- `mimoe-agent.js` contains no ES6+ syntax (arrow functions, const/let, template literals)
- The handler returns a string in all code paths

Report which lines were added in each file and confirm the tool is ready to test with `/mim-deploy` then `/mim-test`.
