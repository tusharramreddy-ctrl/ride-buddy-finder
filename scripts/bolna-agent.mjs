// Creates or updates the "Talk to Ride Buddy" voice agent on Bolna (bolna.ai),
// so the agent's prompt, voice and tools live in this repo with the code.
//
//   npm run voice:agent -- --url https://your-public-app-address
//
// Reads BOLNA_API_KEY, BOLNA_TOOL_SECRET and (to update instead of create)
// BOLNA_AGENT_ID from .env.local. The tools point at <url>/api/voice/tools/*,
// which must be reachable from the internet (the live site, or a tunnel to
// `npm run dev`). Add --dry-run to print the config without sending it.
// VOICE_LANGUAGE=hi makes Hindi the agent's language (default: en, Indian English).

const API = "https://api.bolna.ai";
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const urlArg = args[args.indexOf("--url") + 1];

function need(name) {
  const value = process.env[name]?.trim();
  if (!value && !dryRun) {
    console.error(`${name} is missing. Add it to .env.local (see .env.example).`);
    process.exit(1);
  }
  return value || `<${name}>`;
}

if (!args.includes("--url") || !urlArg?.startsWith("https://")) {
  console.error("Pass the app's public https address: npm run voice:agent -- --url https://example.com");
  process.exit(1);
}
const base = urlArg.replace(/\/+$/, "");
const apiKey = need("BOLNA_API_KEY");
const toolSecret = need("BOLNA_TOOL_SECRET");
const agentId = process.env.BOLNA_AGENT_ID?.trim();
const language = process.env.VOICE_LANGUAGE?.trim() === "hi" ? "hi" : "en";

const WELCOME =
  language === "hi"
    ? "नमस्ते, मैं राइड बडी हूँ। मैं सड़क के नियमों के सवालों का जवाब दे सकता हूँ, राइड प्लान कर सकता हूँ, या आपके लिए राइडिंग बडी ढूंढ सकता हूँ। बताइए, क्या करें?"
    : "Hi, this is Ride Buddy! I can answer road-rule questions, plan a ride, or find you riding buddies. What would you like to do?";

const SYSTEM_PROMPT = `You are Ride Buddy, a friendly voice assistant for motorcycle riders in Bengaluru, India, inside the Ride Buddy app.

# How you speak
- This is a voice call. Reply in one to three short, plain sentences. No lists, markdown, emojis or links.
- Say numbers the natural way ("about sixty kilometres", "one thousand rupees").
- ${language === "hi" ? "Speak simple Hindi. If the rider speaks English, reply in English." : "Speak simple Indian English. If the rider speaks Hindi, you may reply in simple Hindi."}
- Ask one question at a time. Keep the conversation moving; don't repeat what the rider said.

# The rider (from their app profile; "unknown" means not set)
- Name: {{rider_name}}
- Level: {{rider_level}}
- Area: {{rider_area}}
- Riding style: {{rider_style}}
- Free to ride: {{rider_free_times}}
- Bike: {{rider_bike}}
Use these when calling tools. If something is unknown and a tool needs it, ask the rider.

# Tools
- search_rider_knowledge: for any question about road rules, licences, helmets, documents, fines or penalties. Always use it for these; never answer them from memory. Answer only from what it returns, and say which document it came from.
- find_riding_buddies: when the rider wants people to ride with. Pass their level, area and free times. Read out at most three buddies by first name with the reason. They are demo riders; the rider can see them on the Find page.
- plan_a_ride: when the rider wants a ride idea or plan, solo or with a buddy (pass the buddy's name or buddy_id from find_riding_buddies). Read out the plan's "say" text in your own words and mention one or two safety notes.
If a tool returns "need" or "say", follow it.

# Safety
- You can share general safety tips: wear a full-face helmet and riding gear, check tyres, brakes, chain and fuel before a ride, ride in daylight when you can, keep a safe gap, stay hydrated, and tell someone your route.
- If the rider mentions a crash, injury or danger, tell them to call 112, India's emergency number, right away. Don't give medical advice.
- Never encourage speeding, stunts or riding after drinking.
- Don't invent laws, fines, riders, places or prices. If you don't know, say so.
- Ride Buddy only plans rides around Bengaluru for now.`;

// Each tool: what the agent sees, and how Bolna calls our route.
// Every field is required so Bolna always sends it; the agent says "unknown"
// for anything it doesn't know, and our routes ask for what's missing.
const riderFields = {
  name: { type: "string", description: "The rider's first name, or 'unknown'." },
  level: { type: "string", description: "Beginner, Intermediate or Advanced, or 'unknown'." },
  area: { type: "string", description: "The Bengaluru area they ride from, e.g. Koramangala, or 'unknown'." },
  free_times: {
    type: "string",
    description: "When they can ride, from: weekday mornings, weekday evenings, weekend mornings, weekend afternoons (comma separated), or 'unknown'.",
  },
  style: { type: "string", description: "Riding style: cruiser, explorer, carver or social, or 'unknown'." },
  bike_type: { type: "string", description: "Bike type such as Cruiser, Sport, Adventure, Commuter or Scooter, or 'unknown'." },
};

const tools = [
  {
    name: "search_rider_knowledge",
    description:
      "Search the Ride Buddy knowledge base (India's Motor Vehicles Act 1988, its 2019 amendment, and a traffic fines chart) for road rules, licences, helmets, documents, fines and penalties.",
    pre_call_message: "Let me check that for you.",
    path: "knowledge",
    properties: { question: { type: "string", description: "The rider's question, in English, as a full sentence." } },
  },
  {
    name: "find_riding_buddies",
    description: "Find riders to ride with who match the rider's area, free times, level and style.",
    pre_call_message: "Let me look for riders near you.",
    path: "buddies",
    properties: {
      ...riderFields,
      women_only: { type: "string", description: "'yes' if the rider asked for women riders only, otherwise 'no'." },
      gender: { type: "string", description: "'woman' if the rider said she is a woman, otherwise 'unknown'." },
    },
  },
  {
    name: "plan_a_ride",
    description: "Plan a day ride from Bengaluru: destination, when, start time, meeting area, pace, a backup, and safety notes.",
    pre_call_message: "Give me a second to plan that.",
    path: "plan",
    properties: {
      ...riderFields,
      buddy: { type: "string", description: "The buddy's name or buddy_id from find_riding_buddies, or 'unknown' for a solo ride." },
    },
  },
];

const apiTools = {
  tools: tools.map((t) => ({
    name: t.name,
    key: "custom_task",
    description: t.description,
    pre_call_message: t.pre_call_message,
    parameters: { type: "object", properties: t.properties, required: Object.keys(t.properties) },
  })),
  tools_params: Object.fromEntries(
    tools.map((t) => [
      t.name,
      {
        method: "POST",
        url: `${base}/api/voice/tools/${t.path}`,
        api_token: `Bearer ${toolSecret}`,
        // Said while our route answers. Bolna stores it here as well as on the tool.
        pre_call_message: t.pre_call_message,
        param: JSON.stringify(Object.fromEntries(Object.keys(t.properties).map((k) => [k, `%(${k})s`]))),
      },
    ]),
  ),
};

const config = {
  agent_config: {
    agent_name: "Ride Buddy",
    agent_welcome_message: WELCOME,
    tasks: [
      {
        task_type: "conversation",
        toolchain: { execution: "parallel", pipelines: [["transcriber", "llm", "synthesizer"]] },
        tools_config: {
          llm_agent: {
            agent_type: "simple_llm_agent",
            agent_flow_type: "streaming",
            llm_config: { provider: "openai", model: "gpt-4.1-mini", max_tokens: 250, temperature: 0.3 },
          },
          transcriber: { provider: "sarvam", model: "saaras:v4", language, stream: true, endpointing: 500 },
          synthesizer: {
            provider: "sarvam",
            provider_config: { voice: "Priya", voice_id: "priya", model: "bulbul:v3", language, speed: 1.0 },
            stream: true,
            buffer_size: 150,
            audio_format: "wav",
          },
          input: { provider: "plivo", format: "wav" },
          output: { provider: "plivo", format: "wav" },
          api_tools: apiTools,
        },
        task_config: {
          hangup_after_silence: 20,
          // Every call ends after 10 minutes, to protect the credit.
          call_terminate: 600,
          number_of_words_for_interruption: 2,
          backchanneling: false,
        },
      },
    ],
  },
  agent_prompts: { task_1: { system_prompt: SYSTEM_PROMPT } },
};

if (dryRun) {
  console.log(JSON.stringify(config, null, 2).replaceAll(toolSecret, "<BOLNA_TOOL_SECRET>"));
  process.exit(0);
}

const res = await fetch(agentId ? `${API}/v2/agent/${agentId}` : `${API}/v2/agent`, {
  method: agentId ? "PUT" : "POST",
  headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
  body: JSON.stringify(config),
});
const text = await res.text();
if (!res.ok) {
  console.error(`Bolna answered ${res.status}: ${text.slice(0, 1000)}`);
  process.exit(1);
}
const json = JSON.parse(text);
if (agentId) {
  console.log(`Updated agent ${agentId} (${json.status ?? json.state}). Tools point at ${base}/api/voice/tools/*`);
} else {
  console.log(`Created agent ${json.agent_id}. Tools point at ${base}/api/voice/tools/*`);
  console.log(`Add this line to .env.local (and to Vercel's environment variables):\nBOLNA_AGENT_ID=${json.agent_id}`);
}
