import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { BRIEF_QUESTIONS, QUESTION_PARTS } from "../domain/brief.ts";
import type { Brief, BriefQuestion } from "../domain/brief.ts";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { MAX_ANSWER_LENGTH, getBrief, saveBriefAnswer } from "./brief-service.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { addFeature, addProduct } from "./portfolio-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const RAFAEL: User = { ...ANA, id: "rafael-costa", name: "Rafael Costa" };

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, ANA, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

describe("the questions", (): void => {
  it("are four core answers, then the optional change and justification, in the screen's order", (): void => {
    expect(BRIEF_QUESTIONS).toEqual(["customer", "need", "value", "ask", "change", "justification"]);
    const core: BriefQuestion[] = BRIEF_QUESTIONS.filter((question: BriefQuestion): boolean => QUESTION_PARTS[question] === "core");
    expect(core).toEqual(["customer", "need", "value", "ask"]);
  });
});

describe("a brief", (): void => {
  it("starts with every question unanswered", (): void => {
    const brief: Brief = getBrief(databaseWithPix(), "pix");
    for (const question of BRIEF_QUESTIONS) {
      expect(brief.answers[question]).toEqual({ current: null, history: [] });
    }
  });

  it("saves a trimmed answer, signed and dated", (): void => {
    const brief: Brief = saveBriefAnswer(databaseWithPix(), "pix", "need", "  Sending a Pix takes six taps.  ", ANA, "2026-11-18");
    expect(brief.answers.need.current).toEqual({ text: "Sending a Pix takes six taps.", changedOn: "2026-11-18", changedBy: "Ana Souza" });
  });

  it("keeps every earlier version, oldest first", (): void => {
    const database: DatabaseSync = databaseWithPix();
    saveBriefAnswer(database, "pix", "ask", "One squad", ANA, "2026-11-18");
    saveBriefAnswer(database, "pix", "ask", "One squad, about six months", RAFAEL, "2026-11-19");
    const brief: Brief = saveBriefAnswer(database, "pix", "ask", "", ANA, "2026-11-20");

    expect(brief.answers.ask.current).toEqual({ text: "", changedOn: "2026-11-20", changedBy: "Ana Souza" });
    expect(brief.answers.ask.history).toEqual([
      { text: "One squad", changedOn: "2026-11-18", changedBy: "Ana Souza" },
      { text: "One squad, about six months", changedOn: "2026-11-19", changedBy: "Rafael Costa" },
    ]);
  });

  it("adds nothing when the text doesn't change, or an empty answer stays empty", (): void => {
    const database: DatabaseSync = databaseWithPix();
    saveBriefAnswer(database, "pix", "customer", "", ANA, "2026-11-18");
    saveBriefAnswer(database, "pix", "need", "Six taps", ANA, "2026-11-18");
    const brief: Brief = saveBriefAnswer(database, "pix", "need", "Six taps ", RAFAEL, "2026-11-19");

    expect(brief.answers.customer.current).toBeNull();
    expect(brief.answers.need.current?.changedBy).toBe("Ana Souza");
    expect(brief.answers.need.history).toEqual([]);
  });

  it("keeps each question's answers apart", (): void => {
    const database: DatabaseSync = databaseWithPix();
    saveBriefAnswer(database, "pix", "need", "Six taps", ANA, "2026-11-18");
    const brief: Brief = saveBriefAnswer(database, "pix", "value", "Say who and how much", ANA, "2026-11-18");
    expect(brief.answers.need.current?.text).toBe("Six taps");
    expect(brief.answers.value.current?.text).toBe("Say who and how much");
  });

  it("refuses an answer that's too long, and an unknown feature", (): void => {
    const database: DatabaseSync = databaseWithPix();
    const tooLong: string = "x".repeat(MAX_ANSWER_LENGTH + 1);
    expect((): Brief => saveBriefAnswer(database, "pix", "need", tooLong, ANA, "2026-11-18")).toThrow(ValidationError);
    expect((): Brief => getBrief(database, "nope")).toThrow(NotFoundError);
    expect((): Brief => saveBriefAnswer(database, "nope", "need", "x", ANA, "2026-11-18")).toThrow(NotFoundError);
  });
});
