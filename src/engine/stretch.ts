import type { Muscle } from "./types";

/** Stretch plans by body area. Pure data and step lists; names are English and translated by the screen. */

export interface Stretch {
  id: string;
  name: string;
  /** held on the left, then the right */
  sides: boolean;
  cues: string[];
}

export interface StretchArea {
  id: string;
  name: string;
  /** body-map muscles that open this area; none for the full-body plan */
  muscles: Muscle[];
  stretchIds: string[];
}

export interface StretchStep {
  stretchId: string;
  kind: "ready" | "hold";
  /** for a get ready, the side about to be held */
  side: "left" | "right" | null;
  sec: number;
}

export const READY_SEC = 5;
export const HOLD_OPTIONS = [20, 30, 45, 60];
export const DEFAULT_HOLD_SEC = 30;

const STRETCHES: Stretch[] = [
  { id: "neck-side-tilt", name: "Side neck stretch", sides: true, cues: ["Sit or stand tall with your shoulders down", "Tilt your ear toward your shoulder and rest that hand lightly on your head", "Reach the other hand toward the floor to deepen it"] },
  { id: "chin-to-chest", name: "Chin to chest", sides: false, cues: ["Sit tall and let your chin drop toward your chest", "Clasp your hands behind your head and let their weight pull gently", "Don't pull hard; just let your head hang"] },
  { id: "look-down-neck", name: "Look-down neck stretch", sides: true, cues: ["Turn your head toward one armpit and look down", "Put that hand on the back of your head and pull lightly", "Keep the other shoulder down"] },
  { id: "cross-body-shoulder", name: "Cross-body shoulder stretch", sides: true, cues: ["Bring one arm straight across your chest", "Pull it closer with the other forearm, just above the elbow", "Keep the shoulder down, away from your ear"] },
  { id: "sleeper", name: "Sleeper stretch", sides: true, cues: ["Lie on your side, bottom arm in front at shoulder height, elbow bent to a right angle", "With the top hand, gently press the bottom forearm toward the floor", "Stop at a stretch in the back of the shoulder, never pain"] },
  { id: "thread-the-needle", name: "Thread the needle", sides: true, cues: ["Start on your hands and knees", "Slide one arm under your body, palm up, until your shoulder and cheek rest on the floor", "Breathe out and sink a little further with each breath"] },
  { id: "hand-clasp", name: "Behind-the-back hand clasp", sides: false, cues: ["Clasp your hands behind your back", "Straighten your arms and lift them away from your back", "Keep your chest up and your shoulders down"] },
  { id: "doorway-chest", name: "Doorway chest stretch", sides: true, cues: ["Forearm on a door frame, elbow at shoulder height", "Step through with the same-side foot until your chest stretches", "Keep your shoulder down and your ribs in"] },
  { id: "lying-chest-opener", name: "Lying chest opener", sides: false, cues: ["Lie on your back on a rolled towel or foam roller along your spine", "Let your arms fall out to the sides, palms up", "Relax and let gravity open your chest"] },
  { id: "childs-pose", name: "Child's pose", sides: false, cues: ["Kneel, sit back on your heels and reach your arms forward on the floor", "Let your chest sink toward the floor", "Breathe slowly into your back"] },
  { id: "side-reach-childs-pose", name: "Side-reach child's pose", sides: true, cues: ["From child's pose, walk both hands to one side", "Feel the stretch along the other side of your back", "Keep your hips sitting back on your heels"] },
  { id: "knees-to-chest", name: "Knees to chest", sides: false, cues: ["Lie on your back and hug both knees to your chest", "Let your lower back relax into the floor", "Rock gently side to side if it helps"] },
  { id: "lying-twist", name: "Lying spinal twist", sides: true, cues: ["Lie on your back with your arms out wide", "Let both bent knees drop to one side", "Keep both shoulders on the floor"] },
  { id: "cobra", name: "Cobra stretch", sides: false, cues: ["Lie face down with your hands under your shoulders", "Press up gently, keeping your hips on the floor", "Go only as high as feels easy on your lower back"] },
  { id: "standing-side-bend", name: "Standing side bend", sides: true, cues: ["Stand tall and reach one arm overhead", "Lean to the other side, as if reaching over a ball", "Keep both feet planted and your hips still"] },
  { id: "figure-four", name: "Figure-four stretch", sides: true, cues: ["Lie on your back and cross one ankle over the other knee", "Pull the bottom thigh toward your chest", "Keep your head and shoulders relaxed on the floor"] },
  { id: "pigeon", name: "Pigeon stretch", sides: true, cues: ["From your hands and knees, bring one knee forward behind your wrist, shin angled across", "Slide the other leg straight back", "Stay up on your hands, or lower to your forearms for more"] },
  { id: "butterfly", name: "Butterfly stretch", sides: false, cues: ["Sit with the soles of your feet together and your knees out", "Hold your feet and sit tall", "Lean forward from your hips to go deeper"] },
  { id: "standing-quad", name: "Standing quad stretch", sides: true, cues: ["Stand on one leg, holding a wall if you need to", "Pull your other heel toward your bottom", "Keep your knees together and tuck your hips under"] },
  { id: "kneeling-hip-flexor", name: "Kneeling hip flexor stretch", sides: true, cues: ["Kneel on one knee with the other foot flat in front", "Squeeze the glute of the kneeling leg and shift your hips forward", "Keep your body upright; don't arch your back"] },
  { id: "couch-stretch", name: "Couch stretch", sides: true, cues: ["Kneel with your back foot up against a couch or wall", "Step the other foot forward and lift your chest", "If it's too strong, lean your body forward"] },
  { id: "standing-hamstring", name: "Standing hamstring stretch", sides: true, cues: ["Put one heel on a low step, leg straight, toes up", "Lean forward from your hips with a flat back", "Stop when you feel the back of your thigh"] },
  { id: "lying-hamstring", name: "Lying hamstring stretch", sides: true, cues: ["Lie on your back and loop a band or towel around one foot", "Raise the straight leg until you feel a stretch", "Keep the other leg flat on the floor"] },
  { id: "seated-forward-fold", name: "Seated forward fold", sides: false, cues: ["Sit with both legs straight in front of you", "Lean forward from your hips, reaching for your shins or toes", "Keep your back long rather than rounding to reach further"] },
  { id: "wall-calf", name: "Wall calf stretch", sides: true, cues: ["Hands on a wall, one foot back with the heel down", "Lean in, keeping the back leg straight", "Point the back foot straight ahead"] },
  { id: "bent-knee-calf", name: "Bent-knee calf stretch", sides: true, cues: ["Hands on a wall, one foot back with the heel down", "Bend the back knee and sink your hips", "You'll feel it lower down, near the ankle"] },
  { id: "step-calf", name: "Step calf stretch", sides: true, cues: ["Stand with the ball of one foot on a step", "Let that heel drop below the step", "Hold a rail or wall for balance"] },
  { id: "overhead-triceps", name: "Overhead triceps stretch", sides: true, cues: ["Reach one arm overhead and bend the elbow, hand down your back", "With the other hand, gently push the elbow back", "Keep your head up and your ribs in"] },
  { id: "biceps-wall", name: "Biceps wall stretch", sides: true, cues: ["Palm flat on a wall behind you at shoulder height, arm straight", "Slowly turn your body away from the wall", "Stop at a stretch along the front of your arm"] },
  { id: "wrist-flexor", name: "Wrist flexor stretch", sides: true, cues: ["Hold one arm straight in front, palm up", "With the other hand, gently pull your fingers down and back", "Keep the elbow straight"] },
  { id: "wrist-extensor", name: "Wrist extensor stretch", sides: true, cues: ["Hold one arm straight in front, palm down", "With the other hand, gently press the back of your hand down", "Keep the elbow straight"] },
];

const AREAS: StretchArea[] = [
  { id: "neck", name: "Neck", muscles: ["traps"], stretchIds: ["neck-side-tilt", "chin-to-chest", "look-down-neck"] },
  { id: "shoulders", name: "Shoulders", muscles: ["front-delts", "side-delts", "rear-delts"], stretchIds: ["cross-body-shoulder", "sleeper", "thread-the-needle", "hand-clasp"] },
  { id: "chest", name: "Chest", muscles: ["chest"], stretchIds: ["doorway-chest", "hand-clasp", "lying-chest-opener"] },
  { id: "upper-back", name: "Upper back", muscles: ["upper-back", "lats"], stretchIds: ["childs-pose", "side-reach-childs-pose", "thread-the-needle"] },
  { id: "lower-back", name: "Lower back and core", muscles: ["lower-back", "abs", "obliques"], stretchIds: ["knees-to-chest", "lying-twist", "cobra", "standing-side-bend"] },
  { id: "hips", name: "Hips and glutes", muscles: ["glutes", "adductors"], stretchIds: ["figure-four", "pigeon", "butterfly"] },
  { id: "quads", name: "Quads and hip flexors", muscles: ["quads"], stretchIds: ["standing-quad", "kneeling-hip-flexor", "couch-stretch"] },
  { id: "hamstrings", name: "Hamstrings", muscles: ["hamstrings"], stretchIds: ["standing-hamstring", "lying-hamstring", "seated-forward-fold"] },
  { id: "calves", name: "Calves", muscles: ["calves"], stretchIds: ["wall-calf", "bent-knee-calf", "step-calf"] },
  { id: "arms", name: "Arms and wrists", muscles: ["biceps", "triceps", "forearms"], stretchIds: ["overhead-triceps", "biceps-wall", "wrist-flexor", "wrist-extensor"] },
  { id: "full-body", name: "Full body", muscles: [], stretchIds: ["childs-pose", "doorway-chest", "cross-body-shoulder", "figure-four", "kneeling-hip-flexor", "lying-hamstring", "wall-calf"] },
];

const BY_ID = new Map(STRETCHES.map((s) => [s.id, s]));

export const stretchAreas = (): StretchArea[] => AREAS;

export function stretchPlan(areaId: string): { area: StretchArea; stretches: Stretch[] } {
  const area = AREAS.find((a) => a.id === areaId);
  if (!area) throw new Error(`no stretch area ${areaId}`);
  return { area, stretches: area.stretchIds.map((id) => BY_ID.get(id)!) };
}

export const stretchAreaFor = (m: Muscle): StretchArea => AREAS.find((a) => a.muscles.includes(m))!;

/** The timed steps of a plan: a get ready before every hold, left then right where there are sides. */
export function stretchSteps(areaId: string, holdSec: number): StretchStep[] {
  return stretchPlan(areaId).stretches.flatMap((s) =>
    (s.sides ? (["left", "right"] as const) : [null]).flatMap((side): StretchStep[] => [
      { stretchId: s.id, kind: "ready", side, sec: READY_SEC },
      { stretchId: s.id, kind: "hold", side, sec: holdSec },
    ]),
  );
}

export const stretchSeconds = (areaId: string, holdSec: number): number =>
  stretchSteps(areaId, holdSec).reduce((sum, s) => sum + s.sec, 0);
