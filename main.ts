// Picks the sharpest one-liner from a hand-written slate of office jokes.
// Deterministic: no randomness, no network, no dependencies.

import { mkdirSync, writeFileSync } from "node:fs";

type Candidate = {
  text: string;
  angle: string;
};

const candidates: Candidate[] = [
  {
    text: "My manager scheduled a meeting to discuss why my calendar is so full.",
    angle: "calendar-recursion",
  },
  {
    text: "Standup ran forty minutes because everyone had to explain why they had nothing to say.",
    angle: "standup-paradox",
  },
  {
    text: "Our standup has a hard stop at nine-thirty and a soft start at nine-forty.",
    angle: "standup-timing",
  },
  {
    text: "My cubicle neighbour types like the keyboard is testifying against him.",
    angle: "cubicle-neighbour",
  },
  {
    text: "My performance review praised my strong presence in meetings I was never invited to.",
    angle: "performance-review",
  },
  {
    text: "We're back three days a week to collaborate over who booked the room.",
    angle: "return-to-office",
  },
  {
    text: "The coffee machine got a software update, so now it brews an error message first.",
    angle: "coffee-machine",
  },
  {
    text: "My badge opens every door except my own floor, which HR calls security and I call cardio.",
    angle: "badge-door",
  },
];

const OFFICE_OBJECTS = [
  "meeting",
  "manager",
  "calendar",
  "deadline",
  "cubicle",
  "commute",
  "standup",
  "badge",
  "slack",
  "coffee",
  "desk",
  "review",
  "office",
  "inbox",
  "boss",
  "onboarding",
  "room",
  "floor",
];

const RITUALS = ["meeting", "standup", "review", "commute", "calendar", "deadline", "onboarding"];

// A turn reads as a reversal, reveal or price tag, not a continuation.
const TURNS = ["but", "except", "only", "never", "until", "instead", "which", "and i", "wasn't", "was not", "still", "since"];

// The reversal is worth the most: it is the joke, not the framing.
const TURN_POINTS = 16;

const SETUPS = [/\byou know\b/i, /\bhave you noticed\b/i, /\blet me tell you\b/i, /^\s*so\b/i];

const EXPLANATIONS = [/\bwhich is why\b/i, /\bbasically\b/i, /\bget it\b/i, /\bif you know what i mean\b/i, /\bthat's the joke\b/i];

const CLICHES = ["monday", "printer", "could have been an email", "reply all", "circle back", "synergy", "touch base", "per my last email"];

function byteLength(text: string): number {
  return Buffer.byteLength(text, "utf8");
}

function score(candidate: Candidate): { total: number; notes: string[] } {
  const text = candidate.text;
  const lower = text.toLowerCase();
  const notes: string[] = [];
  let total = 50;

  const object = OFFICE_OBJECTS.find((word) => lower.includes(word));
  if (object) {
    total += 12;
    notes.push(`office object "${object}" +12`);
  } else {
    total -= 25;
    notes.push("no office object -25");
  }

  if (RITUALS.some((word) => lower.includes(word))) {
    total += 5;
    notes.push("named ritual +5");
  }

  const tail = lower.slice(Math.floor(lower.length * 0.62));
  const turn = TURNS.find((word) => tail.includes(word));
  if (turn) {
    total += TURN_POINTS;
    notes.push(`turn "${turn}" in last third +${TURN_POINTS}`);
  } else {
    total -= 6;
    notes.push("no turn in last third -6");
  }

  const bytes = byteLength(text);
  if (bytes <= 110) {
    total += 10;
    notes.push("tight +10");
  } else if (bytes <= 140) {
    total += 6;
    notes.push("lean +6");
  } else if (bytes <= 170) {
    total += 2;
    notes.push("long +2");
  } else {
    total -= 8;
    notes.push("overlong -8");
  }

  for (const pattern of SETUPS) {
    if (pattern.test(text)) {
      total -= 10;
      notes.push("setup throat-clearing -10");
    }
  }

  for (const pattern of EXPLANATIONS) {
    if (pattern.test(text)) {
      total -= 15;
      notes.push("explains the punchline -15");
    }
  }

  const cliche = CLICHES.find((word) => lower.includes(word));
  if (cliche) {
    total -= 20;
    notes.push(`overused "${cliche}" -20`);
  }

  const sentenceBreaks = (text.match(/[.!?]\s+[A-Z]/g) || []).length;
  if (sentenceBreaks > 0) {
    total -= 12 * sentenceBreaks;
    notes.push(`extra sentence -${12 * sentenceBreaks}`);
  }

  const exclamations = (text.match(/!/g) || []).length;
  if (exclamations > 0) {
    total -= 6 * exclamations;
    notes.push(`exclamation -${6 * exclamations}`);
  }

  return { total, notes };
}

function assertEntry(text: string): void {
  const bytes = byteLength(text);
  if (bytes < 1 || bytes > 200) throw new Error(`byte length ${bytes} outside 1..200`);
  if (/[\r\n]/.test(text)) throw new Error("entry must be a single line");
  if (!text.trim()) throw new Error("entry is only whitespace");
  if (/https?:\/\//i.test(text)) throw new Error("entry must not contain links");
  if (/\p{Extended_Pictographic}/u.test(text)) throw new Error("entry must not contain emoji");
}

const ranked = candidates
  .map((candidate) => ({ candidate, ...score(candidate) }))
  .sort((a, b) => b.total - a.total || byteLength(a.candidate.text) - byteLength(b.candidate.text));

for (const row of ranked) {
  console.log(`${String(row.total).padStart(3)}  ${row.candidate.angle.padEnd(20)} ${row.candidate.text}`);
}

const winner = ranked[0].candidate;
assertEntry(winner.text);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const outPath = `${outDir}/entry.txt`;
mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, `${winner.text}\n`, "utf8");

console.log("");
console.log(`chosen: ${winner.text}`);
console.log(`angle:  ${winner.angle}`);
console.log(`bytes:  ${byteLength(winner.text)}`);
console.log(`score:  ${ranked[0].total}`);
console.log(`wrote:  ${outPath}`);
console.log(`reasons: ${ranked[0].notes.join("; ")}`);
