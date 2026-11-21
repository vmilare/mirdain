import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { IMPLEMENTATION_STEPS } from "../domain/portfolio.ts";
import type { ImplementationStatus, ImplementationStep, StatusChange, User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { ConflictError, NotFoundError, ValidationError } from "./errors.ts";
import { addFeature, addProduct, getProduct } from "./portfolio-service.ts";
import { getFeatureStatus, moveToNextStep, reopenStep, stepBeside } from "./status-service.ts";

const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Carla Mendes", removedOn: null, removedBy: null };
const CARLA: User = { ...ANA, id: "carla-mendes", name: "Carla Mendes", role: "finance" };

function databaseWithPix(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "" }, CARLA, "2026-10-20");
  addFeature(database, "digital-account", { name: "Pix", description: "", question: "Why?" }, ANA, "2026-10-20");
  return database;
}

function stepsOf(changes: StatusChange[]): ImplementationStep[] {
  return changes.map((change: StatusChange): ImplementationStep => change.step);
}

describe("the steps", (): void => {
  it("run from idea to the CFO's approval, in order", (): void => {
    expect(IMPLEMENTATION_STEPS).toEqual(["idea", "brief", "lever-map", "ideation", "pitch", "approved"]);
  });

  it("know their neighbours, and nothing past either end", (): void => {
    expect(stepBeside("idea", "next")).toBe("brief");
    expect(stepBeside("brief", "previous")).toBe("idea");
    expect(stepBeside("idea", "previous")).toBeNull();
    expect(stepBeside("approved", "next")).toBeNull();
  });
});

describe("a feature's status", (): void => {
  it("starts at idea, signed by who proposed it", (): void => {
    expect(getFeatureStatus(databaseWithPix(), "pix")).toEqual({
      current: { step: "idea", changedOn: "2026-10-20", changedBy: "Ana Souza", reason: null },
      history: [],
    });
  });

  it("moves one step at a time, and reopens an earlier step with its reason, keeping every move", (): void => {
    const database: DatabaseSync = databaseWithPix();
    moveToNextStep(database, "pix", ANA, "2026-10-27");
    moveToNextStep(database, "pix", ANA, "2026-11-03");
    moveToNextStep(database, "pix", ANA, "2026-11-04");
    const status: ImplementationStatus = reopenStep(database, "pix", "brief", "  The CFO wants another bar  ", ANA, "2026-11-05");

    expect(status.current).toEqual({ step: "brief", changedOn: "2026-11-05", changedBy: "Ana Souza", reason: "The CFO wants another bar" });
    expect(stepsOf(status.history)).toEqual(["idea", "brief", "lever-map", "ideation"]);
  });

  it("reopens only an earlier step, and only with a reason", (): void => {
    const database: DatabaseSync = databaseWithPix();
    moveToNextStep(database, "pix", ANA, "2026-10-27");

    expect((): ImplementationStatus => reopenStep(database, "pix", "brief", "Why not", ANA, "2026-10-28")).toThrow(ConflictError);
    expect((): ImplementationStatus => reopenStep(database, "pix", "lever-map", "Why not", ANA, "2026-10-28")).toThrow(ConflictError);
    expect((): ImplementationStatus => reopenStep(database, "pix", "idea", "   ", ANA, "2026-10-28")).toThrow(ValidationError);
    expect(getFeatureStatus(database, "pix").current.step).toBe("brief");
  });

  it("records the CFO's approval with the name of who entered it", (): void => {
    const database: DatabaseSync = databaseWithPix();
    for (let step: number = 1; step < IMPLEMENTATION_STEPS.length; step += 1) {
      moveToNextStep(database, "pix", CARLA, "2026-12-03");
    }

    expect(getFeatureStatus(database, "pix").current).toEqual({ step: "approved", changedOn: "2026-12-03", changedBy: "Carla Mendes", reason: null });
    expect((): ImplementationStatus => moveToNextStep(database, "pix", CARLA, "2026-12-04")).toThrow(ConflictError);
  });

  it("can't go back from idea, and needs an existing feature", (): void => {
    const database: DatabaseSync = databaseWithPix();

    expect((): ImplementationStatus => reopenStep(database, "pix", "idea", "Again", ANA, "2026-10-21")).toThrow(ConflictError);
    expect((): ImplementationStatus => getFeatureStatus(database, "nope")).toThrow(NotFoundError);
  });

  it("shows on the product's list of features", (): void => {
    const database: DatabaseSync = databaseWithPix();
    moveToNextStep(database, "pix", ANA, "2026-10-27");

    expect(getProduct(database, "digital-account").features[0]?.status).toEqual({
      step: "brief",
      changedOn: "2026-10-27",
      changedBy: "Ana Souza",
      reason: null,
    });
  });
});
