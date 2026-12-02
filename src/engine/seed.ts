import type { Equipment, Exercise, Routine, Settings, State } from "./types";

export function defaultEquipment(): Equipment {
  return {
    cablePlates: [
      { weight: 25, count: 4 },
      { weight: 15, count: 4 },
      { weight: 10, count: 4 },
    ],
    dumbbell: { min: 5, max: 35, step: 5 },
    vest: { barLb: 4, bars: 10 },
    bands: [
      { name: "Red", minLb: 15, maxLb: 35, color: "#a5574f" },
      { name: "Black", minLb: 25, maxLb: 65, color: "#3d3d40" },
      { name: "Purple", minLb: 35, maxLb: 85, color: "#75608f" },
      { name: "Green", minLb: 50, maxLb: 125, color: "#5f8a63" },
    ],
  };
}

export function defaultSettings(): Settings {
  return {
    theme: "graphite",
    accent: null,
    warmupChecklist: true,
    rampUpSets: true,
    restDefaults: { compound: 90, accessory: 60, hold: 45 },
  };
}

type Ex = Omit<Exercise, "id" | "restSec"> & { id: string; restSec?: number };

const REST = defaultSettings().restDefaults;

function ex(e: Ex): Exercise {
  return { ...e, restSec: e.restSec ?? REST[e.role] };
}

export function starterExercises(): Exercise[] {
  return [
    // A · Back & Pull
    ex({ id: "cable-row", name: "Seated cable row", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 50 }),
    ex({ id: "lat-pulldown", name: "Lat pulldown", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 50 }),
    ex({ id: "db-row", name: "Single-arm dumbbell row", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 25, harder: "Pause at the top for 2 s" }),
    ex({ id: "face-pull", name: "Face pull", loadKind: "cable", measure: "reps", min: 12, max: 15, sets: 3, role: "accessory", startLoad: 20 }),
    ex({ id: "band-pull-apart", name: "Band pull-apart", loadKind: "band", measure: "reps", min: 15, max: 20, sets: 3, role: "accessory", startLoad: 0, harder: "Hold 2 s at full stretch" }),
    // B · Functional Lower & Core
    ex({ id: "vest-split-squat", name: "Vest split squat", loadKind: "vest", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 2, harder: "Rear foot elevated split squat" }),
    ex({ id: "pull-through", name: "Cable pull-through", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "compound", startLoad: 40 }),
    ex({ id: "woodchop", name: "Cable woodchop", loadKind: "cable", measure: "reps", min: 10, max: 12, sets: 3, role: "accessory", startLoad: 20 }),
    ex({ id: "farmer-carry", name: "Farmer carry", loadKind: "dumbbell", measure: "time", min: 30, max: 45, sets: 3, role: "hold", startLoad: 35, harder: "Single-arm suitcase carry" }),
    ex({ id: "vest-step-up", name: "Vest step-up", loadKind: "vest", measure: "reps", min: 8, max: 12, sets: 3, role: "accessory", startLoad: 2 }),
    // C · Push + Back Accessory
    ex({ id: "vest-push-up", name: "Vest push-up", loadKind: "vest", measure: "reps", min: 8, max: 15, sets: 3, role: "compound", startLoad: 0, harder: "Deficit push-up" }),
    ex({ id: "cable-chest-press", name: "Cable chest press", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 40 }),
    ex({ id: "db-ohp", name: "Dumbbell overhead press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20, harder: "Single-arm press with 3 s lowering" }),
    ex({ id: "straight-arm-pulldown", name: "Straight-arm pulldown", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 30 }),
    ex({ id: "dead-hang", name: "Dead hang", loadKind: "bodyweight", measure: "time", min: 20, max: 40, sets: 3, role: "hold", startLoad: 0, harder: "Weighted hang with the vest" }),
  ];
}

export function starterRoutines(): Routine[] {
  return [
    {
      id: "A",
      name: "A · Back & Pull",
      blocks: [
        { exerciseIds: ["cable-row"] },
        { exerciseIds: ["lat-pulldown"] },
        { exerciseIds: ["db-row"] },
        { exerciseIds: ["face-pull", "band-pull-apart"] },
      ],
      warmup: ["Band pull-aparts × 15", "Band shoulder dislocates × 10", "Cat-cow × 8", "Light face pulls × 12"],
    },
    {
      id: "B",
      name: "B · Functional Lower & Core",
      blocks: [
        { exerciseIds: ["vest-split-squat"] },
        { exerciseIds: ["pull-through", "woodchop"] },
        { exerciseIds: ["farmer-carry"] },
        { exerciseIds: ["vest-step-up"] },
      ],
      warmup: ["Bodyweight squats × 10", "Hip hinges × 10", "Walking lunges × 8 each leg", "Band glute bridges × 12"],
    },
    {
      id: "C",
      name: "C · Push + Back Accessory",
      blocks: [
        { exerciseIds: ["vest-push-up"] },
        { exerciseIds: ["cable-chest-press"] },
        { exerciseIds: ["db-ohp"] },
        { exerciseIds: ["straight-arm-pulldown", "dead-hang"] },
      ],
      warmup: ["Arm circles × 10 each way", "Band pull-aparts × 15", "Scap push-ups × 10", "Light band presses × 12"],
    },
  ];
}

export function seedState(): State {
  const exercises = Object.fromEntries(starterExercises().map((e) => [e.id, e]));
  return {
    version: 1,
    equipment: defaultEquipment(),
    exercises,
    routines: starterRoutines(),
    workouts: [],
    settings: defaultSettings(),
  };
}
