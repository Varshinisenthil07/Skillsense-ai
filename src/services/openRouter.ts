// OpenRouter API helper functions
// This replaces Google Gemini with OpenRouter for AI capabilities

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

// Default model - can be changed to any model available on OpenRouter
const DEFAULT_MODEL = "anthropic/claude-3-haiku";

interface OpenRouterMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

interface OpenRouterOptions {
  model?: string;
  temperature?: number;
  max_tokens?: number;
  response_format?: { type: "json_object" };
}

export async function callOpenRouter(
  messages: OpenRouterMessage[],
  options: OpenRouterOptions = {}
): Promise<string> {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OpenRouter API key not configured. Please add OPENROUTER_API_KEY to your .env.local file.");
  }

  const model = options.model || DEFAULT_MODEL;
  
  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "HTTP-Referer": window.location.origin,
      "X-Title": "SkillSense AI",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.max_tokens ?? 2048,
      ...(options.response_format && { response_format: options.response_format }),
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${error}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

export async function generateContent(
  prompt: string,
  options: OpenRouterOptions = {}
): Promise<string> {
  return callOpenRouter(
    [{ role: "user", content: prompt }],
    options
  );
}

export async function generateJSON<T = Record<string, unknown>>(
  prompt: string,
  options: OpenRouterOptions = {}
): Promise<T> {
  const content = await callOpenRouter(
    [{ role: "user", content: prompt }],
    { ...options, response_format: { type: "json_object" } }
  );
  return JSON.parse(content) as T;
}

export async function chat(
  messages: OpenRouterMessage[],
  options: OpenRouterOptions = {}
): Promise<string> {
  return callOpenRouter(messages, options);
}

