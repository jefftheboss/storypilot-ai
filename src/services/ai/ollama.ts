import { logger } from "@/lib/logger";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || "llama3";
const FALLBACK_MODEL = process.env.OLLAMA_FALLBACK_MODEL || "mistral";

export interface OllamaGenerateOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  format?: "json" | "text";
}

export interface OllamaResponse {
  model: string;
  response: string;
  done: boolean;
}

async function callOllama(
  prompt: string,
  systemPrompt: string,
  options: OllamaGenerateOptions = {}
): Promise<string> {
  const model = options.model || DEFAULT_MODEL;
  const url = `${OLLAMA_BASE_URL}/api/generate`;

  const body = {
    model,
    prompt,
    system: systemPrompt,
    stream: false,
    options: {
      temperature: options.temperature ?? 0.7,
      num_predict: options.maxTokens ?? 4096,
    },
    format: options.format,
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120000),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status}`);
    }

    const data: OllamaResponse = await response.json();
    return data.response;
  } catch (error) {
    logger.warn(`Ollama call failed with ${model}, trying fallback`, { error });

    if (model !== FALLBACK_MODEL) {
      return callOllama(prompt, systemPrompt, { ...options, model: FALLBACK_MODEL });
    }
    throw error;
  }
}

export async function generateText(
  prompt: string,
  systemPrompt: string,
  options?: OllamaGenerateOptions
): Promise<string> {
  return callOllama(prompt, systemPrompt, options);
}

export async function generateJSON<T>(
  prompt: string,
  systemPrompt: string,
  options?: OllamaGenerateOptions
): Promise<T> {
  const response = await callOllama(prompt, systemPrompt, {
    ...options,
    format: "json",
  });

  try {
    return JSON.parse(response) as T;
  } catch {
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T;
    }
    throw new Error("Failed to parse JSON response from Ollama");
  }
}

export async function checkOllamaHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function listModels(): Promise<string[]> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    const data = await response.json();
    return data.models?.map((m: { name: string }) => m.name) || [];
  } catch {
    return [];
  }
}
