import type { Equipment, Exercise, Muscle, Routine, Settings, State } from "./types";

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
  const info = STARTER_INFO[e.id];
  return { ...e, restSec: e.restSec ?? REST[e.role], ...(info ? { muscles: { primary: info.primary, secondary: info.secondary }, cues: info.cues } : {}) };
}

type Info = { primary: Muscle[]; secondary: Muscle[]; cues: string[] };

/** What each starter exercise works and how to do it well. */
export const STARTER_INFO: Record<string, Info> = {
  "cable-row": { primary: ["lats", "upper-back"], secondary: ["biceps", "rear-delts", "forearms"], cues: ["Sit tall and pull the handle to your belly", "Squeeze your shoulder blades together, then let them stretch forward", "Keep your torso still; don't rock the weight"] },
  "lat-pulldown": { primary: ["lats"], secondary: ["biceps", "upper-back", "rear-delts"], cues: ["Kneel facing the tower with arms fully up", "Drive your elbows down to your ribs", "Lean back only slightly; control the way up"] },
  "db-row": { primary: ["lats", "upper-back"], secondary: ["biceps", "rear-delts", "forearms"], cues: ["Flat back, free hand braced on a bench or knee", "Pull the dumbbell toward your hip, not your chest", "Lower until the arm is straight"] },
  "face-pull": { primary: ["rear-delts", "upper-back"], secondary: ["traps", "biceps"], cues: ["Set the cable at face height with the rope", "Pull toward your eyes, elbows high and wide", "Finish with your knuckles pointing back"] },
  "band-pull-apart": { primary: ["rear-delts", "upper-back"], secondary: ["traps"], cues: ["Arms straight out in front at shoulder height", "Pull the band to your chest by spreading your arms", "Return slowly; keep your shoulders down"] },
  "vest-split-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors", "calves"], cues: ["Long stance, front heel planted", "Drop the back knee straight down toward the floor", "Push through the front foot to stand"] },
  "pull-through": { primary: ["glutes", "hamstrings"], secondary: ["lower-back", "abs"], cues: ["Face away from a low cable, rope between your legs", "Push your hips back with a flat back", "Stand tall by squeezing your glutes, not by leaning back"] },
  woodchop: { primary: ["obliques", "abs"], secondary: ["front-delts", "glutes"], cues: ["Cable high to one side, feet wider than shoulders", "Pull across and down to the opposite hip", "Turn through your hips and chest together; arms stay long"] },
  "farmer-carry": { primary: ["forearms", "traps"], secondary: ["abs", "obliques", "glutes"], cues: ["Heavy dumbbells at your sides", "Stand tall, shoulders down and back", "Short, steady steps; don't let the weights swing"] },
  "vest-step-up": { primary: ["quads", "glutes"], secondary: ["hamstrings", "calves"], cues: ["Whole foot on a sturdy box or step", "Drive up through the top leg; don't push off the bottom foot", "Step down slowly"] },
  "vest-push-up": { primary: ["chest"], secondary: ["triceps", "front-delts", "abs"], cues: ["Hands just wider than shoulders, body in one straight line", "Lower until your chest is a fist above the floor", "Elbows about 45° from your body"] },
  "cable-chest-press": { primary: ["chest"], secondary: ["triceps", "front-delts"], cues: ["Face away from a chest-height cable in a split stance", "Press forward until your arms are straight", "Bring the hands back to chest level under control"] },
  "db-ohp": { primary: ["front-delts", "side-delts"], secondary: ["triceps", "traps", "abs"], cues: ["Dumbbells at your shoulders, ribs down", "Press straight up until your arms lock out", "Don't arch your lower back to finish"] },
  "straight-arm-pulldown": { primary: ["lats"], secondary: ["triceps", "abs", "rear-delts"], cues: ["High cable, slight hinge at the hips", "Keep your arms nearly straight", "Sweep the handle down to your thighs"] },
  "dead-hang": { primary: ["forearms", "lats"], secondary: ["upper-back", "abs"], cues: ["Grip a bar shoulder-width with feet off the floor", "Keep your shoulders slightly pulled down, not shrugged to your ears", "Breathe steadily and hold"] },
};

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
    ex({ id: "vest-push-up", name: "Push-up", loadKind: "vest", measure: "reps", min: 8, max: 15, sets: 3, role: "compound", startLoad: 0, harder: "Deficit push-up" }),
    ex({ id: "cable-chest-press", name: "Cable chest press", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 40 }),
    ex({ id: "db-ohp", name: "Dumbbell overhead press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20, harder: "Single-arm press with 3 s lowering" }),
    ex({ id: "straight-arm-pulldown", name: "Straight-arm pulldown", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 30 }),
    ex({ id: "dead-hang", name: "Dead hang", loadKind: "bodyweight", measure: "time", min: 20, max: 40, sets: 3, role: "hold", startLoad: 0, harder: "Weighted hang with the vest" }),
  ];
}

/** Exercises that aren't in a new library: presets bring them in, and the exercise pickers offer them. */
export function catalogExercises(): Exercise[] {
  const info: Record<string, Info> = {
    "cable-curl": { primary: ["biceps"], secondary: ["forearms"], cues: ["Face a low cable, elbows pinned to your sides", "Curl the handle up to your shoulders", "Lower all the way without swinging"] },
    "triceps-pushdown": { primary: ["triceps"], secondary: [], cues: ["Face a high cable, elbows at your sides", "Push down until your arms are straight", "Let your forearms rise back to level, elbows still"] },
    plank: { primary: ["abs"], secondary: ["obliques", "front-delts", "glutes"], cues: ["Forearms under your shoulders, body in one straight line", "Squeeze your glutes and brace your stomach", "Don't let your hips sag or pike up"] },
    "goblet-squat": { primary: ["quads", "glutes"], secondary: ["adductors", "abs"], cues: ["Hold one dumbbell upright against your chest", "Sit down between your heels, chest up", "Stand by pushing the floor away"] },
    "db-rdl": { primary: ["hamstrings", "glutes"], secondary: ["lower-back", "forearms"], cues: ["Dumbbells in front of your thighs, soft knees", "Push your hips back with a flat back until you feel your hamstrings", "Stand tall by driving your hips forward"] },
    "lateral-raise": { primary: ["side-delts"], secondary: ["traps"], cues: ["Dumbbells at your sides, slight bend in the elbows", "Raise out to the sides to shoulder height", "Lower slowly; don't shrug"] },
    "vest-walking-lunge": { primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors", "calves"], cues: ["Long step forward, torso tall", "Drop the back knee toward the floor", "Push through the front foot into the next step"] },
    "pull-up": { primary: ["lats"], secondary: ["biceps", "upper-back", "rear-delts", "forearms", "abs"], cues: ["Overhand grip a little wider than your shoulders, start from a full hang", "Pull until your chin clears the bar, driving your elbows down to your ribs", "Lower all the way to straight arms under control, no swinging"] },
    "chin-up": { primary: ["lats", "biceps"], secondary: ["upper-back", "forearms", "abs"], cues: ["Palms facing you, hands shoulder-width apart", "Pull your chest toward the bar, elbows close in front of you", "Lower to a full hang each rep"] },
    "knee-push-up": { primary: ["chest"], secondary: ["triceps", "front-delts", "abs"], cues: ["Knees on the floor, hands just wider than your shoulders", "Keep one straight line from knees to head", "Lower your chest to a fist above the floor, then press up"] },
    "incline-push-up": { primary: ["chest"], secondary: ["triceps", "front-delts", "abs"], cues: ["Hands on a sturdy bench or box, body in one straight line", "Lower your chest to the edge, elbows about 45° from your body", "The lower the surface, the harder it gets"] },
    "wide-push-up": { primary: ["chest"], secondary: ["front-delts", "triceps", "abs"], cues: ["Hands about one and a half shoulder-widths apart", "Lower straight down, elbows pointing out and back", "Stop when your chest is a fist above the floor"] },
    "diamond-push-up": { primary: ["triceps"], secondary: ["chest", "front-delts", "abs"], cues: ["Thumbs and index fingers touch under your chest in a diamond", "Keep your elbows close to your ribs as you lower", "Body stays in one line; press until your arms are straight"] },
    "decline-push-up": { primary: ["chest", "front-delts"], secondary: ["triceps", "abs"], cues: ["Feet on a bench or box, hands on the floor under your shoulders", "Squeeze your glutes so your hips don't sag", "Lower until your head nearly touches the floor"] },
    "pike-push-up": { primary: ["front-delts"], secondary: ["triceps", "side-delts", "traps"], cues: ["Hips high so your body makes an upside-down V", "Lower the top of your head toward a spot just in front of your hands", "Elbows travel back toward your knees, not out to the sides"] },
    "deficit-push-up": { primary: ["chest"], secondary: ["front-delts", "triceps", "abs"], cues: ["Grip two dumbbells on the floor as handles", "Lower your chest below the level of your hands", "Press back up without letting your hips sag"] },
    "archer-push-up": { primary: ["chest", "triceps"], secondary: ["front-delts", "abs", "obliques"], cues: ["Hands very wide, fingers turned slightly out", "Shift down toward one hand while the other arm stays straight", "Press back to the middle, then switch sides"] },
    "band-push-up": { primary: ["chest"], secondary: ["triceps", "front-delts", "abs"], cues: ["Band across your upper back, one end pinned under each hand", "Do a normal push-up; the band pushes back hardest at the top", "Lock out fully against the band each rep"] },
    "renegade-row": { primary: ["lats", "upper-back"], secondary: ["abs", "obliques", "biceps", "chest"], cues: ["High plank on two dumbbells, feet wide for balance", "Row one dumbbell to your hip without twisting your hips", "Set it down softly, then row the other side"] },
    "machine-row": { primary: ["lats", "upper-back"], secondary: ["biceps", "rear-delts", "forearms"], cues: ["Chest flat on the pad, feet planted, arms reaching to the handles", "Drive your elbows back toward your ribs and squeeze your shoulder blades", "Keep your chest on the pad; don't jerk backward to move the weight"] },
    "chest-supported-row": { primary: ["upper-back", "lats"], secondary: ["rear-delts", "biceps", "forearms"], cues: ["Lie chest down on a low incline bench, dumbbells hanging straight", "Row your elbows back toward your hips and squeeze your shoulder blades", "Keep your chest on the bench; don't lift it to heave the weights up"] },
    "single-arm-cable-row": { primary: ["lats", "upper-back"], secondary: ["biceps", "rear-delts", "obliques"], cues: ["Face a chest-height cable in a split stance, one arm reaching forward", "Pull your elbow back past your ribs, letting the shoulder blade follow", "Keep your hips and chest square; don't twist to move the weight"] },
    "close-grip-pulldown": { primary: ["lats"], secondary: ["biceps", "upper-back", "forearms"], cues: ["Sit tall under a high cable, close handle, palms facing each other", "Pull to your upper chest, driving your elbows down to your sides", "Lean back only slightly; don't swing, and control the way up"] },
    "db-pullover": { primary: ["lats"], secondary: ["chest", "triceps"], cues: ["Lie on the bench, one dumbbell held over your chest with both hands", "With elbows slightly bent, lower it behind your head until you feel a stretch", "Keep your ribs down; don't arch your back to reach further"] },
    "db-bench-press": { primary: ["chest"], secondary: ["triceps", "front-delts"], cues: ["Lie with feet planted and shoulder blades squeezed into the bench", "Press the dumbbells up over your shoulders until your arms are straight", "Lower to chest level, elbows about 45° from your body, not flared wide"] },
    "incline-db-press": { primary: ["chest", "front-delts"], secondary: ["triceps"], cues: ["Set the bench to about 30°, dumbbells beside your upper chest", "Press straight up over your shoulders, wrists stacked over elbows", "Lower slowly; don't arch your back to flatten the angle"] },
    "seated-db-press": { primary: ["front-delts", "side-delts"], secondary: ["triceps"], cues: ["Sit against an upright back rest, dumbbells at shoulder height", "Press up until your arms are straight, without clanking the weights", "Keep your ribs down; don't arch away from the back rest"] },
    "cable-fly": { primary: ["chest"], secondary: ["front-delts"], cues: ["Cables at chest height, split stance; with one pulley, work one arm at a time", "With a soft bend in your elbows, bring your hands together in a wide hug", "Open only until your chest stretches; don't let your hands drift behind you"] },
    "cable-triceps-extension": { primary: ["triceps"], secondary: ["abs"], cues: ["Face away from the cable, hands behind your head, elbows pointing forward", "Straighten your arms up and forward, moving only your forearms", "Keep your ribs down; don't arch your back or let your elbows flare"] },
    "db-curl": { primary: ["biceps"], secondary: ["forearms"], cues: ["Stand tall, dumbbells at your sides, palms facing forward", "Curl up toward your shoulders, elbows staying by your ribs", "Lower all the way; don't swing your hips to lift"] },
    "hammer-curl": { primary: ["biceps", "forearms"], secondary: [], cues: ["Stand tall, dumbbells at your sides, palms facing your thighs", "Curl up with your thumbs leading and elbows by your sides", "Lower all the way without leaning back"] },
    "bulgarian-split-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors"], cues: ["Rest the top of your back foot on the bench, front foot well forward", "Drop your back knee toward the floor, chest leaning slightly forward", "Push through your whole front foot; don't push off the back one"] },
    "db-hip-thrust": { primary: ["glutes"], secondary: ["hamstrings", "abs"], cues: ["Upper back on the bench edge, feet flat, dumbbell held on your hips", "Drive your hips up until your torso is level and your shins are vertical", "Keep your chin tucked and ribs down; don't arch your lower back at the top"] },
    "pallof-press": { primary: ["obliques", "abs"], secondary: ["front-delts"], cues: ["Stand side-on to a chest-height cable, handle held at your chest", "Press straight out, hold for a second, then bring it back", "Resist the pull to turn; keep your hips and shoulders facing forward"] },
    "cable-crunch": { primary: ["abs"], secondary: ["obliques"], cues: ["Kneel facing a high cable, rope held beside your head", "Curl your ribs down toward your hips, rounding your back", "Keep your hips still; don't sit back or pull with your arms"] },
    "barbell-bench-press": { primary: ["chest"], secondary: ["triceps", "front-delts"], cues: ["Set the rack's safety arms just below chest height, or have a spotter", "Shoulder blades squeezed into the bench, feet planted, wrists over elbows", "Lower to your lower chest, elbows about 45° out, then press up over your shoulders"] },
    "barbell-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors", "lower-back", "abs"], cues: ["Set the safety arms just below your lowest point; rest the bar on your upper back, not your neck", "Brace your stomach and sit down between your hips, knees over your toes", "Drive up through your whole foot, chest and hips rising together"] },
    "barbell-deadlift": { primary: ["glutes", "hamstrings", "lower-back"], secondary: ["quads", "traps", "upper-back", "forearms"], cues: ["Bar over the middle of your feet, hips back, hands just outside your legs", "Flatten your back and brace before the bar leaves the floor", "Push the floor away, bar close to your legs; stand tall without leaning back"] },
    "barbell-row": { primary: ["upper-back", "lats"], secondary: ["biceps", "rear-delts", "lower-back", "forearms"], cues: ["Soft knees, hips back, flat back with your chest leaning well forward", "Pull the bar to your lower ribs, driving your elbows back", "Keep your torso still; don't jerk upright to move the weight"] },
    "barbell-ohp": { primary: ["front-delts", "side-delts"], secondary: ["triceps", "traps", "abs"], cues: ["Bar on your upper chest, hands just outside your shoulders, elbows slightly forward", "Squeeze your glutes and press straight up, moving your head back out of the way", "Finish with the bar over your shoulders; don't arch your lower back"] },
    "leg-press": { primary: ["quads", "glutes"], secondary: ["hamstrings", "adductors"], cues: ["Back and hips flat on the pad, feet about shoulder-width on the plate", "Lower until your knees are near 90°, without your hips lifting off the pad", "Push through your whole foot and stop just short of locking your knees"] },
    "leg-extension": { primary: ["quads"], secondary: [], cues: ["Knees level with the machine's pivot, ankle pad just above your feet", "Straighten your legs smoothly and squeeze your thighs at the top", "Lower slowly; don't kick the weight up or let your hips lift"] },
    "leg-curl": { primary: ["hamstrings"], secondary: ["calves"], cues: ["Knees level with the pivot, thigh pad snug, ankle pad behind your lower legs", "Pull your heels down and back as far as you comfortably can", "Let your legs come up slowly, hips and back staying against the seat"] },
    "leg-press-calf-raise": { primary: ["calves"], secondary: [], cues: ["Balls of your feet on the bottom edge of the plate, leave the safety catches on", "Knees almost straight but not locked, push the plate away with your toes", "Let your heels come back until your calves stretch, without bouncing"] },
  };
  const defs: Omit<Exercise, "restSec" | "muscles" | "cues">[] = [
    { id: "cable-curl", name: "Cable curl", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 20 },
    { id: "triceps-pushdown", name: "Triceps pushdown", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 25 },
    { id: "plank", name: "Plank", loadKind: "vest", measure: "time", min: 30, max: 60, sets: 3, role: "hold", startLoad: 0, harder: "Plank with the vest" },
    { id: "goblet-squat", name: "Goblet squat", loadKind: "dumbbell", measure: "reps", min: 8, max: 15, sets: 3, role: "compound", startLoad: 30, harder: "Pause 2 s at the bottom" },
    { id: "db-rdl", name: "Dumbbell Romanian deadlift", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 25, harder: "Single-leg Romanian deadlift" },
    { id: "lateral-raise", name: "Lateral raise", loadKind: "dumbbell", measure: "reps", min: 12, max: 15, sets: 3, role: "accessory", startLoad: 10 },
    { id: "vest-walking-lunge", name: "Vest walking lunge", loadKind: "vest", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 2 },
    { id: "pull-up", name: "Pull-up", loadKind: "vest", measure: "reps", min: 4, max: 10, sets: 3, role: "compound", startLoad: 0, harder: "Slow 3 s lowering" },
    { id: "chin-up", name: "Chin-up", loadKind: "vest", measure: "reps", min: 4, max: 10, sets: 3, role: "compound", startLoad: 0, harder: "Pause 2 s at the top" },
    { id: "knee-push-up", name: "Knee push-up", loadKind: "bodyweight", measure: "reps", min: 8, max: 15, sets: 3, role: "accessory", startLoad: 0, harder: "Full push-up" },
    { id: "incline-push-up", name: "Incline push-up", loadKind: "bodyweight", measure: "reps", min: 8, max: 15, sets: 3, role: "accessory", startLoad: 0, harder: "Use a lower surface" },
    { id: "wide-push-up", name: "Wide push-up", loadKind: "vest", measure: "reps", min: 8, max: 15, sets: 3, role: "compound", startLoad: 0 },
    { id: "diamond-push-up", name: "Diamond push-up", loadKind: "vest", measure: "reps", min: 6, max: 12, sets: 3, role: "accessory", startLoad: 0 },
    { id: "decline-push-up", name: "Decline push-up", loadKind: "vest", measure: "reps", min: 6, max: 12, sets: 3, role: "compound", startLoad: 0 },
    { id: "pike-push-up", name: "Pike push-up", loadKind: "bodyweight", measure: "reps", min: 6, max: 12, sets: 3, role: "compound", startLoad: 0, harder: "Feet up on a box" },
    { id: "deficit-push-up", name: "Deficit push-up", loadKind: "vest", measure: "reps", min: 6, max: 12, sets: 3, role: "compound", startLoad: 0 },
    { id: "archer-push-up", name: "Archer push-up", loadKind: "bodyweight", measure: "reps", min: 4, max: 8, sets: 3, role: "compound", startLoad: 0, harder: "Pause 2 s at the bottom of each side" },
    { id: "band-push-up", name: "Band push-up", loadKind: "band", measure: "reps", min: 8, max: 15, sets: 3, role: "compound", startLoad: 0 },
    { id: "renegade-row", name: "Renegade row", loadKind: "dumbbell", measure: "reps", min: 6, max: 10, sets: 3, role: "compound", startLoad: 20 },
    { id: "machine-row", name: "Chest-supported machine row", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 50 },
    { id: "chest-supported-row", name: "Chest-supported dumbbell row", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20, harder: "Pause at the top for 2 s" },
    { id: "single-arm-cable-row", name: "Single-arm cable row", loadKind: "cable", measure: "reps", min: 10, max: 12, sets: 3, role: "accessory", startLoad: 20 },
    { id: "close-grip-pulldown", name: "Close-grip pulldown", loadKind: "cable", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 50 },
    { id: "db-pullover", name: "Dumbbell pullover", loadKind: "dumbbell", measure: "reps", min: 10, max: 12, sets: 3, role: "accessory", startLoad: 20 },
    { id: "db-bench-press", name: "Dumbbell bench press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 25, harder: "Lower over 3 s" },
    { id: "incline-db-press", name: "Incline dumbbell press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20, harder: "Pause 2 s at the bottom" },
    { id: "seated-db-press", name: "Seated dumbbell press", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 20 },
    { id: "cable-fly", name: "Cable fly", loadKind: "cable", measure: "reps", min: 12, max: 15, sets: 3, role: "accessory", startLoad: 10 },
    { id: "cable-triceps-extension", name: "Overhead cable triceps extension", loadKind: "cable", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 20 },
    { id: "db-curl", name: "Dumbbell curl", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "accessory", startLoad: 15, harder: "Lower over 3 s" },
    { id: "hammer-curl", name: "Hammer curl", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "accessory", startLoad: 15 },
    { id: "bulgarian-split-squat", name: "Bulgarian split squat", loadKind: "dumbbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 15, harder: "Pause 2 s at the bottom" },
    { id: "db-hip-thrust", name: "Dumbbell hip thrust", loadKind: "dumbbell", measure: "reps", min: 10, max: 15, sets: 3, role: "compound", startLoad: 30, harder: "Single-leg hip thrust" },
    { id: "pallof-press", name: "Pallof press", loadKind: "cable", measure: "reps", min: 10, max: 12, sets: 3, role: "accessory", startLoad: 10 },
    { id: "cable-crunch", name: "Kneeling cable crunch", loadKind: "cable", measure: "reps", min: 12, max: 15, sets: 3, role: "accessory", startLoad: 30 },
    { id: "barbell-bench-press", name: "Barbell bench press", loadKind: "barbell", measure: "reps", min: 6, max: 10, sets: 3, role: "compound", startLoad: 65, harder: "Pause 1 s on your chest" },
    { id: "barbell-squat", name: "Barbell back squat", loadKind: "barbell", measure: "reps", min: 6, max: 10, sets: 3, role: "compound", startLoad: 65, harder: "Pause 2 s at the bottom" },
    { id: "barbell-deadlift", name: "Barbell deadlift", loadKind: "barbell", measure: "reps", min: 5, max: 8, sets: 3, role: "compound", startLoad: 95, harder: "Lower over 3 s" },
    { id: "barbell-row", name: "Bent-over barbell row", loadKind: "barbell", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 65, harder: "Pause at the top for 2 s" },
    { id: "barbell-ohp", name: "Barbell overhead press", loadKind: "barbell", measure: "reps", min: 6, max: 10, sets: 3, role: "compound", startLoad: 45, harder: "Lower over 3 s" },
    { id: "leg-press", name: "Leg press", loadKind: "machine", measure: "reps", min: 8, max: 12, sets: 3, role: "compound", startLoad: 90, harder: "Lower over 3 s" },
    { id: "leg-extension", name: "Leg extension", loadKind: "machine", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 40, harder: "Hold 2 s at the top" },
    { id: "leg-curl", name: "Seated leg curl", loadKind: "machine", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 40, harder: "Lower over 3 s" },
    { id: "leg-press-calf-raise", name: "Leg press calf raise", loadKind: "machine", measure: "reps", min: 10, max: 15, sets: 3, role: "accessory", startLoad: 90, harder: "Pause 2 s at the bottom" },
  ];
  return defs.map((d) => {
    const i = info[d.id]!;
    return { ...d, restSec: REST[d.role], muscles: { primary: i.primary, secondary: i.secondary }, cues: i.cues };
  });
}

export interface Preset {
  id: string;
  name: string;
  about: string;
  /** each inner list is one block: a single exercise, or a superset */
  blocks: string[][];
  warmup: string[];
}

const UPPER_WARMUP = ["Arm circles × 10 each way", "Band pull-aparts × 15", "Band shoulder dislocates × 10", "Scap push-ups × 10"];
const ARM_WARMUP = ["Arm circles × 10 each way", "Band pull-aparts × 15", "Light band curls × 15", "Light band pushdowns × 15"];
const LOWER_WARMUP = ["Bodyweight squats × 10", "Hip hinges × 10", "Walking lunges × 8 each leg", "Band glute bridges × 12"];

/** Ready-made routines built from your equipment, to adjust after adding. */
export const PRESETS: Preset[] = [
  { id: "full-body", name: "Full body", about: "One push, one pull, one leg move and core. Good on its own 2–3 times a week", blocks: [["vest-split-squat"], ["cable-row"], ["cable-chest-press"], ["pull-through"], ["plank"]], warmup: ["Arm circles × 10 each way", "Band pull-aparts × 15", "Bodyweight squats × 10", "Hip hinges × 10"] },
  { id: "upper", name: "Upper body", about: "Back, chest and shoulders, with arms paired at the end", blocks: [["cable-row"], ["cable-chest-press"], ["lat-pulldown"], ["db-ohp"], ["cable-curl", "triceps-pushdown"]], warmup: UPPER_WARMUP },
  { id: "lower", name: "Lower body", about: "Squat, hinge and single-leg work with your vest and dumbbells", blocks: [["goblet-squat"], ["db-rdl"], ["vest-walking-lunge"], ["pull-through"], ["vest-step-up"]], warmup: LOWER_WARMUP },
  { id: "push", name: "Push", about: "Chest, shoulders and triceps", blocks: [["cable-chest-press"], ["db-ohp"], ["vest-push-up"], ["lateral-raise", "triceps-pushdown"]], warmup: UPPER_WARMUP },
  { id: "pull", name: "Pull", about: "Back and biceps, heavy rows first", blocks: [["lat-pulldown"], ["cable-row"], ["db-row"], ["face-pull", "cable-curl"]], warmup: ["Band pull-aparts × 15", "Band shoulder dislocates × 10", "Cat-cow × 8", "Light face pulls × 12"] },
  { id: "arms", name: "Arms", about: "Biceps and triceps in pairs, then a grip finisher", blocks: [["db-curl", "cable-triceps-extension"], ["hammer-curl", "triceps-pushdown"], ["cable-curl", "diamond-push-up"], ["farmer-carry"]], warmup: ARM_WARMUP },
  { id: "quick-arms", name: "Quick arms", about: "Two pairs, about 15 minutes. Add after another session or do on its own", blocks: [["cable-curl", "triceps-pushdown"], ["hammer-curl", "diamond-push-up"]], warmup: ARM_WARMUP },
  { id: "arms-shoulders", name: "Arms and shoulders", about: "A shoulder press and raises first, then biceps and triceps in pairs", blocks: [["db-ohp"], ["lateral-raise", "face-pull"], ["db-curl", "triceps-pushdown"], ["hammer-curl", "cable-triceps-extension"]], warmup: ARM_WARMUP },
  { id: "core-carry", name: "Core and carries", about: "Short session: rotation, bracing, grip", blocks: [["woodchop"], ["plank"], ["farmer-carry"], ["dead-hang"]], warmup: ["Cat-cow × 8", "Hip hinges × 10", "Arm circles × 10 each way", "Band glute bridges × 12"] },
];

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
