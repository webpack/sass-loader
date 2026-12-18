import sassMajorVersion from "./sassMajorVersion.js";

/**
 * Skips the running test when the installed `sass` is version 2 or newer.
 * @param {import("node:test").TestContext} t test context
 * @param {string} reason why the test cannot run on Sass 2
 * @returns {boolean} true when the test was skipped and must return early
 */
export default function skipOnSass2(t, reason) {
  if (sassMajorVersion < 2) {
    return false;
  }

  t.skip(reason);

  return true;
}
