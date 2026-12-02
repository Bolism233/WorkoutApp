import { describe, expect, test } from "vitest";
import { defaultEquipment } from "../src/engine/seed";
import { ladderFor, platesFor } from "../src/engine/ladder";

const eq = defaultEquipment();

describe("cable load ladder", () => {
  const ladder = ladderFor("cable", eq).map((s) => s.value);

  test("starts at 10 lb and ends at 200 lb", () => {
    expect(ladder[0]).toBe(10);
    expect(ladder[ladder.length - 1]).toBe(200);
  });

  test("steps by 5 lb except where the plates can't make the load", () => {
    expect(ladder).toContain(15);
    expect(ladder).toContain(185);
    expect(ladder).toContain(190);
    expect(ladder).not.toContain(5);
    expect(ladder).not.toContain(195);
    expect(ladder).toHaveLength(38); // 10..200 by 5 is 39 values, minus 195
  });
});

describe("plate helper", () => {
  test("65 lb loads as 25 + 25 + 15", () => {
    expect(platesFor(65, eq)).toEqual([25, 25, 15]);
  });
  test("uses the fewest plates", () => {
    expect(platesFor(50, eq)).toEqual([25, 25]);
    expect(platesFor(30, eq)).toEqual([15, 15]);
    expect(platesFor(20, eq)).toEqual([10, 10]);
  });
  test("200 lb uses every plate", () => {
    expect(platesFor(200, eq)).toHaveLength(12);
  });
  test("an impossible load has no plates", () => {
    expect(platesFor(195, eq)).toBeNull();
  });
});

describe("other ladders", () => {
  test("bands go Red, Black, Purple, Green", () => {
    expect(ladderFor("band", eq).map((s) => s.label)).toEqual(["Red", "Black", "Purple", "Green"]);
  });
  test("vest goes 0 to 10 bars, 4 lb each", () => {
    const v = ladderFor("vest", eq);
    expect(v).toHaveLength(11);
    expect(v[3]?.label).toBe("+12 lb");
  });
  test("dumbbells go 5 to 35 lb by 5", () => {
    expect(ladderFor("dumbbell", eq).map((s) => s.value)).toEqual([5, 10, 15, 20, 25, 30, 35]);
  });
  test("bodyweight has a single step", () => {
    expect(ladderFor("bodyweight", eq)).toHaveLength(1);
  });
});
