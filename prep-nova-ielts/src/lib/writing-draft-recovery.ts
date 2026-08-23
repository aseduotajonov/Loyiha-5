export const WRITING_DRAFT_BACKUP_VERSION = 1 as const;

export type WritingDraftBackup = {
  version: typeof WRITING_DRAFT_BACKUP_VERSION;
  storageScope: string;
  writingTaskId: string;
  content: string;
  timeSpentSec: number;
  savedAt: string;
};

type SavedWritingDraft = {
  content: string;
  updatedAt: string;
} | null;

export function writingDraftStorageKey(storageScope: string, writingTaskId: string) {
  return `prepnova:writing-draft:${encodeURIComponent(storageScope)}:${encodeURIComponent(writingTaskId)}`;
}

export function createWritingDraftBackup(input: {
  storageScope: string;
  writingTaskId: string;
  content: string;
  timeSpentSec: number;
  savedAt?: string;
}): WritingDraftBackup {
  return {
    version: WRITING_DRAFT_BACKUP_VERSION,
    storageScope: input.storageScope,
    writingTaskId: input.writingTaskId,
    content: input.content,
    timeSpentSec: Math.max(0, Math.floor(input.timeSpentSec)),
    savedAt: input.savedAt ?? new Date().toISOString(),
  };
}

export function parseWritingDraftBackup(
  value: string | null,
  expectedStorageScope: string,
  expectedWritingTaskId: string,
): WritingDraftBackup | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value) as Partial<WritingDraftBackup>;
    if (
      parsed.version !== WRITING_DRAFT_BACKUP_VERSION ||
      parsed.storageScope !== expectedStorageScope ||
      parsed.writingTaskId !== expectedWritingTaskId ||
      typeof parsed.content !== "string" ||
      typeof parsed.timeSpentSec !== "number" ||
      !Number.isFinite(parsed.timeSpentSec) ||
      parsed.timeSpentSec < 0 ||
      typeof parsed.savedAt !== "string" ||
      !Number.isFinite(Date.parse(parsed.savedAt))
    ) {
      return null;
    }

    return {
      version: WRITING_DRAFT_BACKUP_VERSION,
      storageScope: parsed.storageScope,
      writingTaskId: parsed.writingTaskId,
      content: parsed.content,
      timeSpentSec: Math.floor(parsed.timeSpentSec),
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function getWritingDraftRecoveryCandidate(
  backup: WritingDraftBackup | null,
  savedDraft: SavedWritingDraft,
) {
  if (!backup || backup.content === savedDraft?.content) return null;
  if (!savedDraft) return backup;

  return Date.parse(backup.savedAt) > Date.parse(savedDraft.updatedAt) ? backup : null;
}
