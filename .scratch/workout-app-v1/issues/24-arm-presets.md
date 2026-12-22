# 24: Arm workout presets

**What to build:** Three ready-made arm routines in "New routine", next to the existing presets.

**Blocked by:** 22

**Status:** done

## Decisions

- Data only: add the three to `PRESETS` in `src/engine/seed.ts`, after `pull` and before `core-carry`. No engine or screen changes are expected.
- Every exercise already exists (starter or catalog). A curl is always paired with a triceps move in a superset, so each pair works opposite muscles and rest isn't wasted.
- They share one new warm-up, `ARM_WARMUP`: "Arm circles × 10 each way", "Band pull-aparts × 15", "Light band curls × 15", "Light band pushdowns × 15".

| id | Name | About | Blocks (inner list = superset) |
|---|---|---|---|
| arms | Arms | Biceps and triceps in pairs, then a grip finisher | db-curl + cable-triceps-extension; hammer-curl + triceps-pushdown; cable-curl + diamond-push-up; farmer-carry |
| quick-arms | Quick arms | Two pairs, about 15 minutes. Add after another session or do on its own | cable-curl + triceps-pushdown; hammer-curl + diamond-push-up |
| arms-shoulders | Arms and shoulders | A shoulder press and raises first, then biceps and triceps in pairs | db-ohp; lateral-raise + face-pull; db-curl + triceps-pushdown; hammer-curl + cable-triceps-extension |

Chinese (in `PRESET_ZH`): arms 手臂 "二头和三头成对练，最后练握力"; quick-arms 快速手臂 "两组超级组，约 15 分钟。可以接在其他训练后，也可以单独练"; arms-shoulders 手臂与肩 "先做肩推和侧平举，再成对练二头和三头". New warm-ups: "Light band curls × 15" 轻弹力带弯举 × 15, "Light band pushdowns × 15" 轻弹力带下压 × 15.

## Acceptance criteria

- [x] All three listed in "New routine" with name, about line and exercises, in English and Chinese
- [x] Adding each creates a routine at the end of the rotation with those blocks and the warm-up, and brings in exercises the library lacks; tested through the engine
- [x] Adding one twice gives distinct names
- [x] Existing presets and routines unchanged
- [x] No horizontal scroll at 360 px in the New routine sheet, English and Chinese
- [ ] Phone check

Spec: `.scratch/workout-app-v1/spec.md`
