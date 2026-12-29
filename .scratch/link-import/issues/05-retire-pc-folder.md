# 05: Retire the old script folder on the PC

**What to build:** Once the server works (ticket 03), the old copy of the script in the PC folder `PycharmProjects\video2routine` is removed so only the repository's copy is left. The analysis results in its `out` folder stay on the PC and are never committed. Its notes that still matter (keys, machine notes, test history) are carried into the repository's docs first.

**Blocked by:** 03 (Server live on Google Cloud, added as a claude.ai connector)

**Status:** ready-for-agent

- [ ] Anything in the old folder's CLAUDE.md that the repository's docs lack is moved over first (no key values)
- [ ] The old script, setup files and CLAUDE.md are deleted from the PC folder, with the user's go-ahead at the time; `out` stays
- [ ] The PC's Remote Control folder list no longer needs the old folder (tell the user they can remove it there)
- [ ] CLAUDE.md "Start here" no longer mentions the old folder as the script's home
