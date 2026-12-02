// Stops npm scripts early when an older Node is first on PATH (this PC also has Node 18 on C:).
const major = Number(process.versions.node.split(".")[0]);
if (major < 26) {
  console.error(
    `This project needs Node 26 or newer, but Node ${process.versions.node} is running.\n` +
      `On Windows, put the portable Node first on PATH:  export PATH="/s/CodingProject/WorkoutApp/.tools/node-win:$PATH"`,
  );
  process.exit(1);
}
