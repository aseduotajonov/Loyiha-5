import assert from "node:assert/strict";
import test from "node:test";
import { getChangedPracticeAnswerWrites } from "./practice-answer-writes";

const optionIdsByQuestion = new Map([
  ["question-1", new Set(["option-1", "option-2"])],
  ["question-2", new Set<string>()],
  ["question-3", new Set<string>()],
]);

test("skips new blank/default answers and invalid question identities", () => {
  assert.deepEqual(
    getChangedPracticeAnswerWrites(
      {
        "question-1": {
          value: "  ",
          selectedOptionId: "not-an-option",
          markedForReview: false,
        },
        "question-2": {},
        "not-in-this-test": { value: "answer" },
      },
      optionIdsByQuestion,
      [],
    ),
    [],
  );
});

test("normalizes and returns meaningful new answers", () => {
  assert.deepEqual(
    getChangedPracticeAnswerWrites(
      {
        "question-1": {
          value: "  selected answer  ",
          selectedOptionId: "option-1",
        },
        "question-2": { markedForReview: true },
      },
      optionIdsByQuestion,
      [],
    ),
    [
      {
        questionId: "question-1",
        data: {
          textAnswer: "selected answer",
          selectedOptionId: "option-1",
          markedForReview: false,
        },
      },
      {
        questionId: "question-2",
        data: {
          textAnswer: null,
          selectedOptionId: null,
          markedForReview: true,
        },
      },
    ],
  );
});

test("skips answers whose normalized values are unchanged", () => {
  assert.deepEqual(
    getChangedPracticeAnswerWrites(
      {
        "question-1": {
          value: "selected answer",
          selectedOptionId: "option-1",
          markedForReview: true,
        },
        "question-2": {},
      },
      optionIdsByQuestion,
      [
        {
          questionId: "question-1",
          textAnswer: "  selected answer  ",
          selectedOptionId: "option-1",
          markedForReview: true,
        },
        {
          questionId: "question-2",
          textAnswer: "",
          selectedOptionId: null,
          markedForReview: false,
        },
      ],
    ),
    [],
  );
});

test("returns an update when an existing answer is explicitly cleared", () => {
  assert.deepEqual(
    getChangedPracticeAnswerWrites(
      {
        "question-1": {
          value: "",
          selectedOptionId: null,
          markedForReview: false,
        },
      },
      optionIdsByQuestion,
      [
        {
          questionId: "question-1",
          textAnswer: "selected answer",
          selectedOptionId: "option-1",
          markedForReview: true,
        },
      ],
    ),
    [
      {
        questionId: "question-1",
        data: {
          textAnswer: null,
          selectedOptionId: null,
          markedForReview: false,
        },
      },
    ],
  );
});

test("normalizes an invalid selected option to a persisted clear", () => {
  assert.deepEqual(
    getChangedPracticeAnswerWrites(
      {
        "question-1": {
          selectedOptionId: "not-an-option",
        },
      },
      optionIdsByQuestion,
      [
        {
          questionId: "question-1",
          textAnswer: null,
          selectedOptionId: "option-1",
          markedForReview: false,
        },
      ],
    ),
    [
      {
        questionId: "question-1",
        data: {
          textAnswer: null,
          selectedOptionId: null,
          markedForReview: false,
        },
      },
    ],
  );
});
