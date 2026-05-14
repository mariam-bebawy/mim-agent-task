const TOOLS_SCHEMA = [
  {
    type: 'function',
    function: {
      name: 'build_itinerary',
      description: 'Generate a structured day-by-day travel itinerary outline for a given destination and trip duration.',
      parameters: {
        type: 'object',
        properties: {
          destination: {
            type: 'string',
            description: 'The travel destination, e.g. "Paris, France" or "Kyoto, Japan"',
          },
          days: {
            type: 'integer',
            description: 'Number of days for the trip',
          },
        },
        required: ['destination', 'days'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'estimate_budget',
      description: 'Estimate the total trip budget based on destination, number of days, and daily spend level.',
      parameters: {
        type: 'object',
        properties: {
          destination: {
            type: 'string',
            description: 'The travel destination',
          },
          days: {
            type: 'integer',
            description: 'Number of days for the trip',
          },
          budget_level: {
            type: 'string',
            enum: ['budget', 'mid-range', 'luxury'],
            description: 'Daily spend level: budget, mid-range, or luxury',
          },
        },
        required: ['destination', 'days', 'budget_level'],
      },
    },
  },
];

const DAILY_RATES = {
  budget:    { Europe: 80,  Asia: 40,  Americas: 70,  default: 60  },
  'mid-range': { Europe: 200, Asia: 120, Americas: 180, default: 150 },
  luxury:    { Europe: 600, Asia: 400, Americas: 500, default: 450 },
};

function detectRegion(destination) {
  const d = destination.toLowerCase();
  if (/france|italy|spain|germany|uk|england|portugal|greece|amsterdam|rome|paris|berlin|london|barcelona|madrid|prague|vienna/.test(d)) return 'Europe';
  if (/japan|china|thailand|vietnam|indonesia|bali|tokyo|kyoto|bangkok|singapore|korea|india/.test(d)) return 'Asia';
  if (/usa|canada|mexico|brazil|new york|los angeles|miami|toronto|cancun|argentina/.test(d)) return 'Americas';
  return 'default';
}

const TOOL_HANDLERS = {
  build_itinerary: ({ destination, days }) => {
    const sections = [];
    for (let i = 1; i <= Math.min(days, 10); i++) {
      sections.push(`Day ${i}: Arrival/exploration of ${destination} — [morning sightseeing, afternoon cultural visit, evening dining]`);
    }
    if (days > 10) sections.push(`Days 11–${days}: Extended exploration, day trips, leisure time.`);
    return `Itinerary outline for ${days} day(s) in ${destination}:\n${sections.join('\n')}\n\nNote: Customize each day based on your interests. The AI will fill in specific recommendations.`;
  },

  estimate_budget: ({ destination, days, budget_level }) => {
    const region = detectRegion(destination);
    const rates = DAILY_RATES[budget_level] || DAILY_RATES['mid-range'];
    const dailyRate = rates[region] || rates.default;
    const total = dailyRate * days;
    return `Estimated budget for ${days} day(s) in ${destination} (${budget_level}): ~$${total} USD total (~$${dailyRate}/day). Includes accommodation, meals, and local transport. Flights not included.`;
  },
};

function executeTool(name, argsJson) {
  const handler = TOOL_HANDLERS[name];
  if (!handler) return `Error: unknown tool "${name}"`;
  try {
    const args = typeof argsJson === 'string' ? JSON.parse(argsJson) : (argsJson ?? {});
    return String(handler(args));
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

module.exports = { TOOLS_SCHEMA, executeTool };
