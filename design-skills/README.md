# Design skills for WorkoutApp

Full copies of the design skills chosen for this project, kept here so any
Claude session working in this folder can read them before building UI.

| Skill | From | When to use |
| --- | --- | --- |
| unslop/ | heydamir/unslop (CC BY 4.0) | Before and after building each screen: audit for AI-looking UI, set a direction, fix in passes |
| mobile-native/ | emilkowalski/skills (MIT) | App shell setup and any touch UI: viewport, tap feedback, safe areas, 16px inputs |
| animate/ | emilkowalski/skills (MIT) | Any motion: rest timer, set-logged feedback, sheets |
| emil-design-eng/ | emilkowalski/skills (MIT) | Polish and review of components: press states, easing, durations |

Not copied: unslop's scripts/ (live-site snapshot and story video tooling).
To install these for every project in Claude Code instead:
  claude plugin install unslop --marketplace heydamir/unslop
  /plugin marketplace add emilkowalski/skills  then  /plugin install emil@emilkowalski
