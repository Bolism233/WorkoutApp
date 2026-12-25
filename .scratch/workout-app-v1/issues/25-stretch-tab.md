# 25: Stretch tab

**What to build:** A fifth tab, Stretch. You pick the area you want to stretch, by tapping the body diagram or a list, and get that area's plan of three or four stretches. Start runs it as a guided timer: one stretch at a time, a countdown for each side, a buzz when it's time to switch or move on.

**Blocked by:** none

**Status:** done

## Decisions (agreed with the user 2026-12-25)

- **Guided timer**, not a plain list.
- **Nothing is saved.** Stretch sessions don't go in History or backups; stored data and the backup format don't change. The only thing remembered is the hold length, in its own localStorage key `wk.stretch.hold.v1` (outside the app state, not synced, not in backups).
- **Tips and a video link**, no stick figures: each stretch has two or three short form tips and a "Watch a demo video" YouTube search, like exercises.

### Where it lives

- Tab order: Today, **Stretch**, History, Routines, Setup. Route `#stretch`. The tab bar grid goes from 4 to 5 columns; labels must fit at 360 px in English and Chinese.
- Tab icon: a standing figure with arms raised, drawn in the same 24-unit stroke style as the other tab icons.
- The data and the step list are pure logic in `src/engine/stretch.ts`, reached through the engine (`engine.stretchAreas()`, `engine.stretchPlan(areaId)`, `engine.stretchSteps(areaId, holdSec)`), so they're tested through the engine. The screen is `src/ui/stretch.tsx`.

### Screen 1: pick an area

- Title "Stretch", line under it "Pick an area to loosen up."
- The body diagram (the existing `Body` from `musclemap.tsx`) with the Front/Back switch. Every muscle is tappable; tapping one opens the plan of the area it belongs to (table below).
- Under it, a "Full body" button (the after-workout plan), then a two-column grid of the ten areas by name. Same result as tapping the diagram.

### Screen 2: the plan

- Back button to the area picker, the area name, "About {n} min" (the total of every hold and every 5 s get-ready, rounded up to a whole minute).
- "Hold each" stepper: 20, 30, 45 or 60 s; default 30; remembered in `wk.stretch.hold.v1`.
- The stretches in order: name, "{n} s" or "{n} s each side", the tips, and a small "Watch a demo video" link (YouTube search for `"<name> stretch"`, or `"<中文名> 拉伸"` in Chinese, opened in a new tab).
- A big "Start" button.

### Screen 3: the guided timer

- Steps come from `stretchSteps`: before every hold a 5 s **get ready**, then the **hold**. A stretch with sides is left then right: get ready, left, get ready, right. So a plan always starts with a get ready.
- On screen: "Stretch {a} of {b}", the stretch name large, the side ("Left side" / "Right side") when it has one, the moving figure (ticket 26), a countdown ring with the seconds (same ring style as the rest timer), the controls, and the tips below them. During get ready the label is "Get ready" and the ring counts the 5 s; when the next hold is the right side, it says "Switch sides".
- Countdown by end time (like the rest timer), so it stays right if the phone sleeps or the app is in the background.
- A short tick (`tick()`) when a get ready ends, and `buzz()` when a hold ends. Steps move on by themselves.
- Controls: Pause / Resume, Previous (to the start of the previous stretch; on the first, restart it), Skip (to the next stretch's get ready), End (back to the plan).
- The screen stays awake while the timer runs (reuse `createWakeLock`).
- After the last hold: "All done", "{area} · {n} min", and a "Back to stretches" button that returns to the area picker.
- Leaving the tab mid-session just stops it, no prompt.
- Settled while building: the Back control is labelled "Previous" (the existing "Back" text means the back of the body). Previous and Skip keep a paused timer paused; Skip on the last stretch finishes. If the app was away longer than the remaining steps, it catches up by the clock and lands on All done. The get-ready ring is grey, the hold ring the accent colour. The video search doesn't add "stretch" (拉伸) when the name already has it.

### Areas

Each body-map muscle belongs to exactly one area.

| id | Name | Muscles on the diagram | Plan, in order |
|---|---|---|---|
| neck | Neck | traps | neck-side-tilt, chin-to-chest, look-down-neck |
| shoulders | Shoulders | front-delts, side-delts, rear-delts | cross-body-shoulder, sleeper, thread-the-needle, hand-clasp |
| chest | Chest | chest | doorway-chest, hand-clasp, lying-chest-opener |
| upper-back | Upper back | upper-back, lats | childs-pose, side-reach-childs-pose, thread-the-needle |
| lower-back | Lower back and core | lower-back, abs, obliques | knees-to-chest, lying-twist, cobra, standing-side-bend |
| hips | Hips and glutes | glutes, adductors | figure-four, pigeon, butterfly |
| quads | Quads and hip flexors | quads | standing-quad, kneeling-hip-flexor, couch-stretch |
| hamstrings | Hamstrings | hamstrings | standing-hamstring, lying-hamstring, seated-forward-fold |
| calves | Calves | calves | wall-calf, bent-knee-calf, step-calf |
| arms | Arms and wrists | biceps, triceps, forearms | overhead-triceps, biceps-wall, wrist-flexor, wrist-extensor |
| full-body | Full body (not on the diagram; its own button) | none | childs-pose, doorway-chest, cross-body-shoulder, figure-four, kneeling-hip-flexor, lying-hamstring, wall-calf |

### Stretches

"Sides" means it's held on the left, then the right.

| id | Name | Sides | Tips |
|---|---|---|---|
| neck-side-tilt | Side neck stretch | yes | Sit or stand tall with your shoulders down · Tilt your ear toward your shoulder and rest that hand lightly on your head · Reach the other hand toward the floor to deepen it |
| chin-to-chest | Chin to chest | no | Sit tall and let your chin drop toward your chest · Clasp your hands behind your head and let their weight pull gently · Don't pull hard; just let your head hang |
| look-down-neck | Look-down neck stretch | yes | Turn your head toward one armpit and look down · Put that hand on the back of your head and pull lightly · Keep the other shoulder down |
| cross-body-shoulder | Cross-body shoulder stretch | yes | Bring one arm straight across your chest · Pull it closer with the other forearm, just above the elbow · Keep the shoulder down, away from your ear |
| sleeper | Sleeper stretch | yes | Lie on your side, bottom arm in front at shoulder height, elbow bent to a right angle · With the top hand, gently press the bottom forearm toward the floor · Stop at a stretch in the back of the shoulder, never pain |
| thread-the-needle | Thread the needle | yes | Start on your hands and knees · Slide one arm under your body, palm up, until your shoulder and cheek rest on the floor · Breathe out and sink a little further with each breath |
| hand-clasp | Behind-the-back hand clasp | no | Clasp your hands behind your back · Straighten your arms and lift them away from your back · Keep your chest up and your shoulders down |
| doorway-chest | Doorway chest stretch | yes | Forearm on a door frame, elbow at shoulder height · Step through with the same-side foot until your chest stretches · Keep your shoulder down and your ribs in |
| lying-chest-opener | Lying chest opener | no | Lie on your back on a rolled towel or foam roller along your spine · Let your arms fall out to the sides, palms up · Relax and let gravity open your chest |
| childs-pose | Child's pose | no | Kneel, sit back on your heels and reach your arms forward on the floor · Let your chest sink toward the floor · Breathe slowly into your back |
| side-reach-childs-pose | Side-reach child's pose | yes | From child's pose, walk both hands to one side · Feel the stretch along the other side of your back · Keep your hips sitting back on your heels |
| knees-to-chest | Knees to chest | no | Lie on your back and hug both knees to your chest · Let your lower back relax into the floor · Rock gently side to side if it helps |
| lying-twist | Lying spinal twist | yes | Lie on your back with your arms out wide · Let both bent knees drop to one side · Keep both shoulders on the floor |
| cobra | Cobra stretch | no | Lie face down with your hands under your shoulders · Press up gently, keeping your hips on the floor · Go only as high as feels easy on your lower back |
| standing-side-bend | Standing side bend | yes | Stand tall and reach one arm overhead · Lean to the other side, as if reaching over a ball · Keep both feet planted and your hips still |
| figure-four | Figure-four stretch | yes | Lie on your back and cross one ankle over the other knee · Pull the bottom thigh toward your chest · Keep your head and shoulders relaxed on the floor |
| pigeon | Pigeon stretch | yes | From your hands and knees, bring one knee forward behind your wrist, shin angled across · Slide the other leg straight back · Stay up on your hands, or lower to your forearms for more |
| butterfly | Butterfly stretch | no | Sit with the soles of your feet together and your knees out · Hold your feet and sit tall · Lean forward from your hips to go deeper |
| standing-quad | Standing quad stretch | yes | Stand on one leg, holding a wall if you need to · Pull your other heel toward your bottom · Keep your knees together and tuck your hips under |
| kneeling-hip-flexor | Kneeling hip flexor stretch | yes | Kneel on one knee with the other foot flat in front · Squeeze the glute of the kneeling leg and shift your hips forward · Keep your body upright; don't arch your back |
| couch-stretch | Couch stretch | yes | Kneel with your back foot up against a couch or wall · Step the other foot forward and lift your chest · If it's too strong, lean your body forward |
| standing-hamstring | Standing hamstring stretch | yes | Put one heel on a low step, leg straight, toes up · Lean forward from your hips with a flat back · Stop when you feel the back of your thigh |
| lying-hamstring | Lying hamstring stretch | yes | Lie on your back and loop a band or towel around one foot · Raise the straight leg until you feel a stretch · Keep the other leg flat on the floor |
| seated-forward-fold | Seated forward fold | no | Sit with both legs straight in front of you · Lean forward from your hips, reaching for your shins or toes · Keep your back long rather than rounding to reach further |
| wall-calf | Wall calf stretch | yes | Hands on a wall, one foot back with the heel down · Lean in, keeping the back leg straight · Point the back foot straight ahead |
| bent-knee-calf | Bent-knee calf stretch | yes | Hands on a wall, one foot back with the heel down · Bend the back knee and sink your hips · You'll feel it lower down, near the ankle |
| step-calf | Step calf stretch | yes | Stand with the ball of one foot on a step · Let that heel drop below the step · Hold a rail or wall for balance |
| overhead-triceps | Overhead triceps stretch | yes | Reach one arm overhead and bend the elbow, hand down your back · With the other hand, gently push the elbow back · Keep your head up and your ribs in |
| biceps-wall | Biceps wall stretch | yes | Palm flat on a wall behind you at shoulder height, arm straight · Slowly turn your body away from the wall · Stop at a stretch along the front of your arm |
| wrist-flexor | Wrist flexor stretch | yes | Hold one arm straight in front, palm up · With the other hand, gently pull your fingers down and back · Keep the elbow straight |
| wrist-extensor | Wrist extensor stretch | yes | Hold one arm straight in front, palm down · With the other hand, gently press the back of your hand down · Keep the elbow straight |

All names, tips, area names and screen text have Chinese (stretch and area text in their own tables in `i18n.ts`; screen text in `ZH`).

- Added later (2026-12-25, asked by the user): each muscle group on the body diagram is labelled like an anatomy chart (name beside the body, thin leader line, dot on the muscle), in English and Chinese, front and back. Tapping a label opens that area, like tapping the muscle.

## Acceptance criteria

- [x] Stretch tab between Today and History; tab bar fits five tabs at 360 px, English and Chinese
- [x] Every body-map muscle belongs to exactly one area, and every area's plan uses only listed stretches; tested through the engine
- [x] Steps: a get ready before every hold, sides left then right, holds use the chosen length, total time adds up; tested through the engine
- [x] Tapping the diagram or a name opens that area's plan; Full body has its own button
- [x] Hold length 20/30/45/60 s, remembered across reloads, not part of the app state or backups
- [x] Guided timer counts down by end time, moves on by itself, ticks and buzzes, Pause/Back/Skip/End work, screen stays awake, "All done" at the end
- [x] Every stretch name, tip and area name is translated; every new `t("...")` string has Chinese
- [x] No horizontal scroll at 360 px on any of the three screens, English and Chinese
- [x] Stored data, sync and backups unchanged
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
