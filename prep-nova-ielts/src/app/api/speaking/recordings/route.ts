import { SPEAKING_ENABLED, speakingComingSoonMessage } from "@/constants/speaking";
import { TranscriptSource } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { StorageConfigurationError, storeUpload } from "@/lib/storage";
import {
  getPublishedSpeakingQuestion,
  getSpeakingAudioPlaybackUrl,
  getSpeakingAiUsage,
  saveSpeakingRecording,
  SpeakingSubmissionError,
  transcribeSpeakingAudio,
} from "@/lib/speaking";
import { speakingRecordingMetadataSchema } from "@/lib/validations/speaking";
import { limitUser } from "@/lib/rate-limit";

export const runtime = "nodejs";

const allowedTypes = new Set([
  "audio/webm",
  "audio/mp4",
  "video/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/m4a",
  "audio/x-m4a",
]);

export async function POST(request: Request) {
  if (!SPEAKING_ENABLED) {
    return NextResponse.json({ error: speakingComingSoonMessage }, { status: 503 });
  }

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const limited = await limitUser(session.user.id, "upload");
  if (limited) return limited;
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid recording upload." }, { status: 400 });
  }
  const file = formData.get("file");
  const parsed = speakingRecordingMetadataSchema.safeParse({
    speakingQuestionId: formData.get("speakingQuestionId"),
    submissionId: formData.get("submissionId") || null,
    durationSec: parseOptionalNumber(formData.get("durationSec")),
    preparationSec: parseOptionalNumber(formData.get("preparationSec")),
  });

  if (!(file instanceof File) || file.size === 0 || !parsed.success) {
    return NextResponse.json({ error: "A valid speaking recording is required." }, { status: 400 });
  }

  const baseType = file.type.toLowerCase().split(";")[0];
  if (!allowedTypes.has(baseType)) {
    return NextResponse.json(
      { error: "Use a WEBM, MP4, MP3, M4A, or WAV recording." },
      { status: 400 },
    );
  }

  if (file.size > 24 * 1024 * 1024) {
    return NextResponse.json({ error: "Recording must be smaller than 24MB." }, { status: 400 });
  }

  const [question, usage, existingDraft] = await Promise.all([
    getPublishedSpeakingQuestion(parsed.data.speakingQuestionId),
    getSpeakingAiUsage(session.user.id),
    prisma.speakingSubmission.findFirst({
      where: {
        ...(parsed.data.submissionId ? { id: parsed.data.submissionId } : {}),
        userId: session.user.id,
        speakingQuestionId: parsed.data.speakingQuestionId,
        status: "DRAFT",
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);
  if (!question) {
    return NextResponse.json({ error: "Speaking question is not available." }, { status: 404 });
  }
  if (parsed.data.submissionId && !existingDraft) {
    return NextResponse.json({ error: "Speaking draft was not found." }, { status: 404 });
  }

  let audioUrl: string;
  try {
    audioUrl = await storeUpload(file, "speaking", getAudioExtension(baseType));
  } catch (error) {
    console.error("[speaking-recording] Storage provider rejected an upload.", {
      configurationError: error instanceof StorageConfigurationError,
      errorCode: getErrorCode(error),
    });
    return NextResponse.json(
      { error: "Recording storage is temporarily unavailable." },
      { status: error instanceof StorageConfigurationError ? 503 : 502 },
    );
  }

  const canUseAi =
    usage.remaining > 0 || existingDraft?.transcriptSource === TranscriptSource.OPENAI;
  const transcription = canUseAi
    ? await transcribeSpeakingAudio(file, question.prompt)
    : {
        transcript: "",
        transcriptSource: TranscriptSource.NONE,
        provider: "mock" as const,
        model: "manual-transcript",
        error: "Your monthly AI speaking limit has been reached. Enter the transcript manually.",
      };

  try {
    const submission = await saveSpeakingRecording({
      userId: session.user.id,
      speakingQuestionId: parsed.data.speakingQuestionId,
      submissionId: parsed.data.submissionId,
      audioUrl,
      transcript: transcription.transcript,
      transcriptSource: transcription.transcriptSource,
      durationSec: parsed.data.durationSec,
      preparationSec: parsed.data.preparationSec,
    });

    return NextResponse.json({
      submissionId: submission.id,
      audioUrl: getSpeakingAudioPlaybackUrl(submission.id),
      transcript: transcription.transcript,
      transcriptSource: transcription.transcriptSource,
      transcriptionMode: transcription.provider,
      transcriptionModel: transcription.model,
      warning: transcription.error,
      limitReached: !canUseAi,
      usage: await getSpeakingAiUsage(session.user.id),
    });
  } catch (error) {
    if (error instanceof SpeakingSubmissionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[speaking-recording] Unable to persist an uploaded recording.", {
      errorCode: getErrorCode(error),
    });
    return NextResponse.json(
      { error: "Unable to save this recording. Try again or use a typed transcript." },
      { status: 500 },
    );
  }
}

function getErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code).slice(0, 64)
    : "unknown";
}

function parseOptionalNumber(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getAudioExtension(mimeType: string) {
  if (mimeType.includes("mp4") || mimeType.includes("m4a")) return ".m4a";
  if (mimeType.includes("mpeg")) return ".mp3";
  if (mimeType.includes("wav")) return ".wav";
  return ".webm";
}
