/// <reference types="node" />
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { decodeImport } from "../src/engine/backup";
import { setup } from "./helpers";

// A made-up import code written by the Python script's encoder; server/tests/test_import_code.py
// keeps the file in step with that encoder.
const code = readFileSync("server/tests/fixtures/tiny_import.txt", "utf8");

test("the app reads an import code written by the script", async () => {
  const data = await decodeImport(code);
  expect(data).toMatchObject({
    app: "video2routine",
    version: 1,
    source: { url: "https://example.com/made-up", platform: "youtube", title: "Made-up core" },
    routine: { name: "Made-up core", warmup: ["March × 20"] },
    exercises: [
      { key: "dead-bug", name: "Dead bug", nameZh: "死虫", sets: 3, min: 8, max: 10, image: null },
      { key: "side-plank", name: "Side plank", measure: "time", sets: null, min: 30, max: 30, needsReview: true, image: null },
    ],
  });
  const preview = setup().engine.previewImport(data);
  expect(preview.routineName).toBe("Made-up core");
  expect(preview.items.map((i) => i.name)).toEqual(["Dead bug", "Side plank"]);
});
