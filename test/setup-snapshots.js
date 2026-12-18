import path from "node:path";
import { snapshot } from "node:test";

import sassMajorVersion from "./helpers/sassMajorVersion.js";

// Store snapshots in `test/__snapshots__/<file>.snap` to match the previous
// (jest) layout instead of putting them next to each test file.
// Sass 2 prints some CSS differently, so it keeps its own snapshots in `sass-2/`.
snapshot.setResolveSnapshotPath((testFilePath) => {
  const dir = path.dirname(testFilePath);
  const file = path.basename(testFilePath);

  return sassMajorVersion >= 2
    ? path.join(dir, "__snapshots__", "sass-2", `${file}.snap`)
    : path.join(dir, "__snapshots__", `${file}.snap`);
});
