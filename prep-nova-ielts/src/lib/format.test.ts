import assert from "node:assert/strict";
import test from "node:test";
import { displayTestTitle } from "./format";

test("displayTestTitle drops the test number when the test has a name", () => {
  assert.equal(displayTestTitle("P1 · Test 129: Campsite Reservation Form"), "P1 · Campsite Reservation Form");
});

test("displayTestTitle keeps the test number when there is no name", () => {
  assert.equal(displayTestTitle("P1 · Test 106"), "P1 · Test 106");
  assert.equal(displayTestTitle("IELTS Listening Mock Test 1"), "IELTS Listening Mock Test 1");
});

test("displayTestTitle leaves other titles unchanged", () => {
  assert.equal(
    displayTestTitle("Listening 199 · Part 1: Great Sandcastle Center"),
    "Listening 199 · Part 1: Great Sandcastle Center",
  );
});
