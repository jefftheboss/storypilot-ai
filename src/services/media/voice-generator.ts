import { VoiceType } from "@prisma/client";
import { uploadFile } from "@/lib/minio";
import { logger } from "@/lib/logger";
import { generateId } from "@/lib/utils";

const COQUI_TTS_URL = process.env.COQUI_TTS_URL || "http://localhost:5002";
const PIPER_TTS_URL = process.env.PIPER_TTS_URL || "http://localhost:5003";

const VOICE_MODELS: Record<VoiceType, { model: string; speaker?: string }> = {
  MALE: { model: "tts_models/en/ljspeech/tacotron2-DDC", speaker: "male" },
  FEMALE: { model: "tts_models/en/ljspeech/tacotron2-DDC", speaker: "female" },
  DOCUMENTARY: { model: "tts_models/en/ljspeech/tacotron2-DDC", speaker: "documentary" },
  STORYTELLING: { model: "tts_models/en/ljspeech/tacotron2-DDC", speaker: "storytelling" },
  MOTIVATIONAL: { model: "tts_models/en/ljspeech/tacotron2-DDC", speaker: "motivational" },
};

export interface VoiceGenerationResult {
  audioUrl: string;
  storageKey: string;
  duration: number;
  voiceType: VoiceType;
}

export async function generateVoice(
  text: string,
  voiceType: VoiceType,
  storyId: string
): Promise<VoiceGenerationResult> {
  logger.info("Generating voice", { voiceType, textLength: text.length, storyId });

  const voiceConfig = VOICE_MODELS[voiceType];

  try {
    const audioBuffer = await callCoquiTTS(text, voiceConfig.model);
    const storageKey = `audio/${storyId}/${generateId()}.wav`;
    const audioUrl = await uploadFile(storageKey, audioBuffer, "audio/wav");

    const duration = estimateDuration(text);

    return { audioUrl, storageKey, duration, voiceType };
  } catch (error) {
    logger.warn("Coqui TTS failed, trying Piper", { error });
    return generateVoicePiper(text, voiceType, storyId);
  }
}

async function callCoquiTTS(text: string, model: string): Promise<Buffer> {
  const response = await fetch(`${COQUI_TTS_URL}/api/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_name: model }),
    signal: AbortSignal.timeout(120000),
  });

  if (!response.ok) {
    throw new Error(`Coqui TTS error: ${response.status}`);
  }

  return Buffer.from(await response.arrayBuffer());
}

async function generateVoicePiper(
  text: string,
  voiceType: VoiceType,
  storyId: string
): Promise<VoiceGenerationResult> {
  const piperVoices: Record<VoiceType, string> = {
    MALE: "en_US-lessac-medium",
    FEMALE: "en_US-amy-medium",
    DOCUMENTARY: "en_GB-alan-medium",
    STORYTELLING: "en_US-lessac-medium",
    MOTIVATIONAL: "en_US-ryan-medium",
  };

  const response = await fetch(`${PIPER_TTS_URL}/api/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: piperVoices[voiceType] }),
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    // Fallback: generate placeholder audio metadata
    logger.warn("All TTS services unavailable, creating placeholder");
    const storageKey = `audio/${storyId}/${generateId()}.wav`;
    const placeholderBuffer = createSilentWav(estimateDuration(text));
    const audioUrl = await uploadFile(storageKey, placeholderBuffer, "audio/wav");
    return {
      audioUrl,
      storageKey,
      duration: estimateDuration(text),
      voiceType,
    };
  }

  const audioBuffer = Buffer.from(await response.arrayBuffer());
  const storageKey = `audio/${storyId}/${generateId()}.wav`;
  const audioUrl = await uploadFile(storageKey, audioBuffer, "audio/wav");

  return {
    audioUrl,
    storageKey,
    duration: estimateDuration(text),
    voiceType,
  };
}

function estimateDuration(text: string): number {
  const words = text.split(/\s+/).length;
  return Math.ceil(words / 2.5); // ~150 words per minute
}

function createSilentWav(durationSeconds: number): Buffer {
  const sampleRate = 22050;
  const numSamples = sampleRate * durationSeconds;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  return buffer;
}

export async function previewVoice(
  text: string,
  voiceType: VoiceType
): Promise<Buffer> {
  const previewText = text.slice(0, 200);
  try {
    return await callCoquiTTS(previewText, VOICE_MODELS[voiceType].model);
  } catch {
    const result = await generateVoicePiper(previewText, voiceType, "preview");
    const { getFile } = await import("@/lib/minio");
    return getFile(result.storageKey);
  }
}
