import { uploadFile } from "@/lib/minio";
import { logger } from "@/lib/logger";
import { generateId } from "@/lib/utils";

const SD_URL = process.env.STABLE_DIFFUSION_URL || "http://localhost:7860";

export interface ImageGenerationOptions {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  seed?: number;
}

export interface GeneratedImage {
  url: string;
  storageKey: string;
  prompt: string;
  seed?: number;
}

const THUMBNAIL_NEGATIVE =
  "blurry, low quality, text, watermark, logo, deformed, ugly, bad anatomy";

const SCENE_NEGATIVE =
  "blurry, low quality, watermark, text, deformed, ugly, bad anatomy, cartoon unless specified";

export async function generateImage(
  options: ImageGenerationOptions,
  storyId: string,
  type: "thumbnail" | "scene" | "background"
): Promise<GeneratedImage> {
  logger.info("Generating image", { type, prompt: options.prompt.slice(0, 50) });

  const width = options.width || (type === "thumbnail" ? 1280 : 1080);
  const height = options.height || (type === "thumbnail" ? 720 : 1920);

  try {
    const imageBuffer = await callStableDiffusion({
      ...options,
      width,
      height,
      negativePrompt:
        options.negativePrompt ||
        (type === "thumbnail" ? THUMBNAIL_NEGATIVE : SCENE_NEGATIVE),
    });

    const storageKey = `images/${storyId}/${type}/${generateId()}.png`;
    const url = await uploadFile(storageKey, imageBuffer, "image/png");

    return { url, storageKey, prompt: options.prompt, seed: options.seed };
  } catch (error) {
    logger.warn("Stable Diffusion unavailable, generating placeholder", { error });
    return generatePlaceholderImage(options.prompt, storyId, type, width, height);
  }
}

async function callStableDiffusion(
  options: ImageGenerationOptions
): Promise<Buffer> {
  const response = await fetch(`${SD_URL}/sdapi/v1/txt2img`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt: options.prompt,
      negative_prompt: options.negativePrompt,
      width: options.width || 1080,
      height: options.height || 1920,
      steps: options.steps || 25,
      cfg_scale: 7,
      seed: options.seed || -1,
      sampler_name: "DPM++ 2M Karras",
    }),
    signal: AbortSignal.timeout(180000),
  });

  if (!response.ok) {
    throw new Error(`Stable Diffusion API error: ${response.status}`);
  }

  const data = await response.json();
  const base64Image = data.images?.[0];
  if (!base64Image) throw new Error("No image returned from SD");

  return Buffer.from(base64Image, "base64");
}

async function generatePlaceholderImage(
  prompt: string,
  storyId: string,
  type: string,
  width: number,
  height: number
): Promise<GeneratedImage> {
  // Generate a minimal valid PNG placeholder
  const storageKey = `images/${storyId}/${type}/${generateId()}.png`;
  const placeholder = createGradientPNG(width, height);
  const url = await uploadFile(storageKey, placeholder, "image/png");
  return { url, storageKey, prompt };
}

function createGradientPNG(width: number, height: number): Buffer {
  // Minimal 1x1 PNG as placeholder - real implementation would use canvas/sharp
  const png1x1 = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64"
  );
  void width;
  void height;
  return png1x1;
}

export async function generateThumbnail(
  title: string,
  thumbnailText: string,
  category: string,
  storyId: string
): Promise<GeneratedImage> {
  const prompt = `YouTube thumbnail, vertical format, dramatic ${category} theme, 
bold text overlay "${thumbnailText}", cinematic lighting, high contrast, 
professional thumbnail design, eye-catching, viral style, 4k quality`;

  return generateImage(
    { prompt, width: 1280, height: 720, steps: 30 },
    storyId,
    "thumbnail"
  );
}

export async function generateSceneImages(
  script: string,
  category: string,
  sceneCount: number,
  storyId: string
): Promise<GeneratedImage[]> {
  const scenes = splitScriptIntoScenes(script, sceneCount);
  const images: GeneratedImage[] = [];

  for (let i = 0; i < scenes.length; i++) {
    const prompt = `Cinematic scene for ${category} story: ${scenes[i]}, 
dramatic lighting, vertical composition 9:16, photorealistic, high detail, 
moody atmosphere, professional photography`;

    const image = await generateImage(
      { prompt, width: 1080, height: 1920, steps: 20, seed: i * 1000 },
      storyId,
      "scene"
    );
    images.push(image);
  }

  return images;
}

function splitScriptIntoScenes(script: string, count: number): string[] {
  const sentences = script.match(/[^.!?]+[.!?]+/g) || [script];
  const perScene = Math.ceil(sentences.length / count);
  const scenes: string[] = [];

  for (let i = 0; i < count; i++) {
    const start = i * perScene;
    scenes.push(sentences.slice(start, start + perScene).join(" ").trim());
  }

  return scenes.filter(Boolean);
}

export async function generateThumbnailVariants(
  title: string,
  thumbnailText: string,
  category: string,
  storyId: string,
  count = 3
): Promise<GeneratedImage[]> {
  const variants: GeneratedImage[] = [];
  const styles = [
    "dark dramatic",
    "bright colorful",
    "minimalist bold",
  ];

  for (let i = 0; i < count; i++) {
    const prompt = `${styles[i]} YouTube thumbnail, ${category} theme, 
text "${thumbnailText}", cinematic, viral thumbnail style`;
    const image = await generateImage(
      { prompt, width: 1280, height: 720, seed: i * 999 },
      storyId,
      "thumbnail"
    );
    variants.push(image);
  }

  return variants;
}
