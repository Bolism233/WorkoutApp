# 26: Stretch figures

**What to build:** Every stretch in the Stretch tab shows a moving illustrated figure of a man doing it: on each card of the plan, and large during the guided timer. The figure eases into the stretch, holds it, and an orange glow shows where you should feel it.

**Blocked by:** 25

**Status:** done

## Decisions (agreed with the user 2026-12-25)

- **Style:** a flat illustration of a man with human proportions: short hair, a face, a blue tank top, dark shorts, bare arms and legs shaped by muscle outlines, white trainers, a soft shadow on one side of each part. Not a stick figure. Drawn by code from the same jointed skeleton as the exercise figures (`src/ui/figure.tsx`: `PersonBody`, `STRETCH_FIGS`, `StretchFigure`), so it moves and can be flipped. The user approved the three samples (lying hamstring, pigeon, side neck) on 2026-12-25 and asked for the rest in the same style.
- **Only the stretch figures change.** Exercise and warm-up figures keep the plain style.
- **Feel it here:** an orange glow on the part that should feel the stretch, growing as the figure eases in (`feel` on the move).
- **Props** where the stretch uses them: a mat for floor stretches, a box for a step, a wall or door frame (`wall`), a strap (`bandToFoot`).
- **Sides:** the drawing shows the figure's left side (a figure facing right shows its left side to the viewer). During the timer the right side shows the figure flipped.
- **Timer:** during get ready the figure plays its ease-in loop; during the hold it stays in the stretch, breathing slowly (`hold`). With reduced motion, the start pose is ghosted behind the stretch.
- The video link stays, as an extra.
- Settled while building: in the timer the tips sit below the controls so heading, figure, ring and buttons fit on one screen at 360 × 780; figure and ring sizes follow the screen height. Figures animate only while on screen. Views: most are side views; look-down-neck, cross-body-shoulder, standing-side-bend and butterfly are front views; thread-the-needle is seen from the head end; side-reach child's pose and lying twist are seen from above on a mat; sleeper lies on his side facing the viewer. Lying chest opener was redrawn from the side (lying on a roller) because from above it looked like standing.
- Weaker ones the user may want changed after the phone check: thread-the-needle (crowded at full stretch), side-reach child's pose and lying twist (from above), the two wrist stretches (hands small at full-body size).

- Redrawn after the user's phone check (2026-12-25: "understandable, but they look unreasonable"), so a real body could move that way: standing side bend (the spine now curves and the shirt stays joined to level shorts; the lower hand slides down the thigh), chin to chest (head nods about the neck, elbows beside the face), sleeper, thread the needle, side-reach child's pose, lying twist (lying, bare feet, knees fall to one side) and seated forward fold (long back, head in line).

- Redrawn again after a second phone check (2026-12-25): thread the needle (hips stay high over visible thighs, the threading arm lies straight on the floor, the supporting elbow points out, no box-shaped hips) and knees to chest (thighs pulled onto the chest, heels near the thighs, hands round the shins, glow along the lower back).

- Thread the needle is now a side view (2026-12-25): from the head end the sloping torso looked upright with the head dropped to the floor. Side view: table-top start; at full stretch the hips stay high over the knees, the torso slopes down, the head rests on the mat, and the threading arm lies along the mat under the chest. The views list above is out of date for this one.

- Thread the needle redrawn to a reference photo the user sent (2026-12-25): at full stretch the near arm is almost straight with the hand under the face, the far arm comes out from under the chest and lies palm up on the mat toward the knees, drawn in the darker far-side shade so left and right can be told apart. From now on, when unsure of a pose, look up the real form (or use the user's photo) before drawing.

- Checked every stretch against written guides (2026-12-25, the user asked) and adjusted nine: lying chest opener (roller from tailbone to head, the arm lowered out to the side is visible), standing hamstring (box at knee height, standing leg nearly straight, flat-back hinge), wrist extensor (the other hand presses the back of the hand down), figure four (crossed near leg, hands behind the far thigh), cobra (smooth arch, elbows by the ribs, hips down), hand clasp (arms lift only 30–40°), cross-body shoulder, lying twist and chin to chest. The user likes the light/dark treatment (far-side limbs darker), now also used to tell left from right in cross-body shoulder (helping arm), lying twist (bottom leg) and wrist extensor (helping hand).

- Chin to chest (2026-12-25, phone check): the seat looked broken off the thighs because the hips floated above a box that the thighs sank into. The box is lower and the shorts round over the seat, so he sits on it.

- Figure four is now seen from above, lying across the frame on a mat (head to the left), because from the side the crossed knee points at the viewer and the "4" never shows (2026-12-25, still unclear on the phone). The crossed leg is on top in normal skin, the leg pulled to the chest is underneath in the darker shade. Top-down figures can set `lie` to be turned a quarter turn and framed by their mat.

- Figure four rebuilt from two reference photos the user sent (2026-12-28): a body-tracking tool marked the joints, which were turned into a view from above. The crossed knee sits level with the waist, out to the side; the leg underneath has its thigh pointing up and its shin reaching long toward the feet; both hands hold that leg below the knee, one arm under the crossed thigh. Arms rest along the sides at the start.

## Acceptance criteria

- [x] All 31 stretches have a figure, each checked by eye at start, halfway and full stretch
- [x] Figure on every plan card, and large in the timer; flipped for the right side; held during the hold
- [x] No horizontal scroll at 360 px; the timer still fits buttons on screen at 360 × 780
- [x] Exercise and warm-up figures unchanged (every exercise figure compared pixel for pixel against main)
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
