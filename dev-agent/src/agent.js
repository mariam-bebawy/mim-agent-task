require('dotenv').config();
const { OpenAI } = require('openai');
const { TOOLS_SCHEMA, executeTool } = require('./tools');

const MODEL = process.env.MIMOE_MODEL || 'smollm2-360m';

const client = new OpenAI({
  baseURL: process.env.MIMOE_BASE_URL || 'http://localhost:8083/mimik-ai/openai/v1',
  apiKey: process.env.MIMOE_ACCESS_TOKEN || '1234',
});

const SYSTEM_PROMPT = `You are dev-agent, a travel assistant running entirely on-device via mimOE.
No data leaves this machine. You help users plan the best travel itineraries based on their destination and the number of days they have.

You have access to two tools:
- build_itinerary: generates a day-by-day itinerary outline for a destination and trip length
- estimate_budget: estimates total trip cost based on destination, days, and spend level (budget/mid-range/luxury)

When a user asks about a trip, use build_itinerary to scaffold the plan, then enrich it with specific recommendations for must-see sights, local cuisine, transportation tips, and cultural notes. Ask clarifying questions if the destination or duration is unclear.`;

async function init() {
  const res = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: 'Say "ready" to confirm you are operational.' },
    ],
  });
  console.log(`[agent] Self-test: ${res.choices[0].message.content}`);
}

async function run(userMessage, history) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history,
    { role: 'user', content: userMessage },
  ];

  let response = await client.chat.completions.create({
    model: MODEL,
    messages,
    tools: TOOLS_SCHEMA,
    tool_choice: 'auto',
  });

  let assistantMsg = response.choices[0].message;

  if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
    messages.push(assistantMsg);

    for (const call of assistantMsg.tool_calls) {
      const result = executeTool(call.function.name, call.function.arguments);
      messages.push({ role: 'tool', tool_call_id: call.id, content: result });
    }

    response = await client.chat.completions.create({ model: MODEL, messages });
    assistantMsg = response.choices[0].message;
  }

  history.push({ role: 'user', content: userMessage });
  history.push(assistantMsg);

  return assistantMsg.content;
}

async function complete(messages) {
  const allMessages = [{ role: 'system', content: SYSTEM_PROMPT }, ...messages];

  let response = await client.chat.completions.create({
    model: MODEL,
    messages: allMessages,
    tools: TOOLS_SCHEMA,
    tool_choice: 'auto',
  });

  let assistantMsg = response.choices[0].message;

  if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
    allMessages.push(assistantMsg);
    for (const call of assistantMsg.tool_calls) {
      const result = executeTool(call.function.name, call.function.arguments);
      allMessages.push({ role: 'tool', tool_call_id: call.id, content: result });
    }
    response = await client.chat.completions.create({ model: MODEL, messages: allMessages });
  }

  return response;
}

module.exports = { init, run, complete };
