import assert from "node:assert/strict";
import {
  createWritingDraftBackup,
  getWritingDraftRecoveryCandidate,
  parseWritingDraftBackup,
  writingDraftStorageKey,
} from "./writing-draft-recovery";

const taskId = "task-1";
const storageScope = "user-1";
const backup = createWritingDraftBackup({
  storageScope,
  writingTaskId: taskId,
  content: "A device-only draft",
  timeSpentSec: 42.9,
  savedAt: "2026-08-05T10:01:00.000Z",
});

assert.equal(writingDraftStorageKey(storageScope, taskId), "prepnova:writing-draft:user-1:task-1");
assert.equal(backup.timeSpentSec, 42);
assert.deepEqual(parseWritingDraftBackup(JSON.stringify(backup), storageScope, taskId), backup);
assert.equal(parseWritingDraftBackup("not-json", storageScope, taskId), null);
assert.equal(parseWritingDraftBackup(JSON.stringify(backup), "user-2", taskId), null);
assert.equal(parseWritingDraftBackup(JSON.stringify(backup), storageScope, "another-task"), null);

assert.equal(
  getWritingDraftRecoveryCandidate(backup, {
    content: "A server draft",
    updatedAt: "2026-08-05T10:00:00.000Z",
  }),
  backup,
);
assert.equal(
  getWritingDraftRecoveryCandidate(backup, {
    content: "A server draft",
    updatedAt: "2026-08-05T10:02:00.000Z",
  }),
  null,
);
assert.equal(
  getWritingDraftRecoveryCandidate(backup, {
    content: backup.content,
    updatedAt: "2026-08-05T10:00:00.000Z",
  }),
  null,
);
assert.equal(getWritingDraftRecoveryCandidate(backup, null), backup);

console.log("writing-draft-recovery tests passed");
