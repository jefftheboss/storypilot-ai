import { exec } from "child_process";
import { promisify } from "util";
import { writeFile, mkdir, readFile, unlink } from "fs/promises";
import { join } from "path";
import { StoryDuration, VoiceType } from "@prisma/client";
import { uploadFile, getFile } from "@/lib/minio";
import { logger } from "@/lib/logger";
import { generateId } from "@/lib/utils";
import { VideoScene, VideoRenderJob } from "@/types";

const execAsync = promisify(exec);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const TEMP_DIR = process.env.TEMP_DIR || "/tmp/storypilot";

const DURATION_SECONDS: Record<StoryDuration, number> = {
  THIRTY_SECONDS: 30,
  SIXTY_SECONDS: 60,
  NINETY_SECONDS: 90,
  THREE_MINUTES: 180,
};

export interface VideoRenderResult {
  url: string;
  storageKey: string;
  duration: number;
  width: number;
  height: number;
  fileSize: number;
  scenes: VideoScene[];
}

export async function renderVideo(job: VideoRenderJob): Promise<VideoRenderResult> {
  const workDir = join(TEMP_DIR, job.videoId);
  await mkdir(workDir, { recursive: true });

  logger.info("Starting video render", { videoId: job.videoId, scenes: job.scenes.length });

  try {
    // Download assets
    const audioPath = join(workDir, "audio.wav");
    const audioKey = extractStorageKey(job.audioUrl);
    const audioBuffer = await getFile(audioKey);
    await writeFile(audioPath, audioBuffer);

    const scenePaths: string[] = [];
    for (let i = 0; i < job.scenes.length; i++) {
      const scene = job.scenes[i];
      const scenePath = join(workDir, `scene_${i}.png`);
      const imageKey = extractStorageKey(scene.imageUrl);
      const imageBuffer = await getFile(imageKey);
      await writeFile(scenePath, imageBuffer);
      scenePaths.push(scenePath);
    }

    // Build FFmpeg filter complex for Ken Burns effects and captions
    const outputPath = join(workDir, "output.mp4");
    const filterComplex = buildFilterComplex(job.scenes, job.captions);
    const sceneInputs = scenePaths.map((_, i) => `-loop 1 -t ${getSceneDuration(job.scenes, i)} -i scene_${i}.png`).join(" ");

    const ffmpegCmd = `${FFMPEG} -y ${sceneInputs} -i audio.wav \
      -filter_complex "${filterComplex}" \
      -map "[vout]" -map ${job.scenes.length}:a \
      -c:v libx264 -preset medium -crf 23 \
      -c:a aac -b:a 192k \
      -pix_fmt yuv420p -movflags +faststart \
      -s 1080x1920 -r 30 \
      output.mp4`;

    await execAsync(ffmpegCmd, { cwd: workDir, timeout: 600000 });

    const videoBuffer = await readFile(outputPath);
    const storageKey = `videos/${job.storyId}/${job.videoId}.mp4`;
    const url = await uploadFile(storageKey, videoBuffer, "video/mp4");

    const duration = job.scenes[job.scenes.length - 1]?.endTime || 60;

    // Cleanup temp files
    await cleanup(workDir);

    return {
      url,
      storageKey,
      duration,
      width: 1080,
      height: 1920,
      fileSize: videoBuffer.length,
      scenes: job.scenes,
    };
  } catch (error) {
    logger.error("Video render failed", { videoId: job.videoId, error });
    await cleanup(workDir);
    throw error;
  }
}

function buildFilterComplex(
  scenes: VideoScene[],
  captions: Array<{ text: string; startTime: number; endTime: number }>
): string {
  const filters: string[] = [];

  scenes.forEach((scene, i) => {
    const duration = scene.endTime - scene.startTime;
    let effect = "";

    switch (scene.effect) {
      case "ken_burns":
        effect = `zoompan=z='min(zoom+0.001,1.3)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${Math.round(duration * 30)}:s=1080x1920:fps=30`;
        break;
      case "zoom_in":
        effect = `zoompan=z='min(zoom+0.002,1.5)':d=${Math.round(duration * 30)}:s=1080x1920:fps=30`;
        break;
      case "zoom_out":
        effect = `zoompan=z='if(lte(zoom,1.0),1.5,max(1.001,zoom-0.002))':d=${Math.round(duration * 30)}:s=1080x1920:fps=30`;
        break;
      default:
        effect = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setpts=PTS-STARTPTS`;
    }

    filters.push(`[${i}:v]${effect},setpts=PTS-STARTPTS[v${i}]`);
  });

  const concatInputs = scenes.map((_, i) => `[v${i}]`).join("");
  filters.push(`${concatInputs}concat=n=${scenes.length}:v=1:a=0[vconcat]`);

  // Add captions
  if (captions.length > 0) {
    let captionFilter = "[vconcat]";
    captions.forEach((cap, i) => {
      const escaped = cap.text.replace(/'/g, "\\'").replace(/:/g, "\\:");
      const isLast = i === captions.length - 1;
      const outLabel = isLast ? "[vout]" : `[vcap${i}]`;
      captionFilter += `drawtext=text='${escaped}':fontsize=48:fontcolor=white:borderw=3:bordercolor=black:x=(w-text_w)/2:y=h*0.75:enable='between(t,${cap.startTime},${cap.endTime})'${outLabel}`;
      if (!isLast) captionFilter += ";[vcap" + i + "]";
    });
    filters.push(captionFilter);
  } else {
    filters.push("[vconcat]null[vout]");
  }

  return filters.join(";");
}

function getSceneDuration(scenes: VideoScene[], index: number): number {
  return scenes[index].endTime - scenes[index].startTime;
}

function extractStorageKey(url: string): string {
  const parts = url.split("/");
  const bucketIndex = parts.findIndex((p) => p.includes("storypilot"));
  return parts.slice(bucketIndex + 1).join("/");
}

async function cleanup(dir: string): Promise<void> {
  try {
    const { rm } = await import("fs/promises");
    await rm(dir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

export function buildScenesFromImages(
  images: Array<{ url: string }>,
  totalDuration: number
): VideoScene[] {
  const sceneDuration = totalDuration / images.length;
  const effects: VideoScene["effect"][] = [
    "ken_burns", "zoom_in", "zoom_out", "pan_left", "pan_right", "static",
  ];

  return images.map((img, i) => ({
    id: generateId(),
    imageUrl: img.url,
    startTime: i * sceneDuration,
    endTime: (i + 1) * sceneDuration,
    effect: effects[i % effects.length],
  }));
}

export function getTargetDuration(duration: StoryDuration): number {
  return DURATION_SECONDS[duration];
}

export async function getRenderProgress(videoId: string): Promise<number> {
  const { redis } = await import("@/lib/redis");
  const progress = await redis.get(`render:progress:${videoId}`);
  return progress ? parseInt(progress, 10) : 0;
}

export async function setRenderProgress(
  videoId: string,
  progress: number
): Promise<void> {
  const { redis } = await import("@/lib/redis");
  await redis.set(`render:progress:${videoId}`, progress.toString(), "EX", 3600);
}

export async function addBackgroundMusic(
  videoPath: string,
  musicPath: string,
  outputPath: string,
  musicVolume = 0.15
): Promise<void> {
  const cmd = `${FFMPEG} -y -i "${videoPath}" -i "${musicPath}" \
    -filter_complex "[1:a]volume=${musicVolume}[music];[0:a][music]amix=inputs=2:duration=first" \
    -c:v copy "${outputPath}"`;
  await execAsync(cmd, { timeout: 300000 });
}

export async function extractThumbnail(
  videoPath: string,
  outputPath: string,
  timestamp = "00:00:01"
): Promise<void> {
  const cmd = `${FFMPEG} -y -i "${videoPath}" -ss ${timestamp} -vframes 1 "${outputPath}"`;
  await execAsync(cmd, { timeout: 30000 });
}
