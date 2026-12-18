import { info as sassInfo } from "sass";
import { info as sassEmbeddedInfo } from "sass-embedded";

/**
 * @param {string} info `info` export of a Sass implementation
 * @returns {number} major version
 */
function getMajorVersion(info) {
  return Number(info.split("\t")[1].split(".")[0]);
}

const sassMajorVersion = getMajorVersion(sassInfo);
const sassEmbeddedMajorVersion = getMajorVersion(sassEmbeddedInfo);

// Snapshots and skips are chosen per major, so both packages must agree.
if (sassMajorVersion !== sassEmbeddedMajorVersion) {
  throw new Error(
    `"sass" (${sassMajorVersion}.x) and "sass-embedded" (${sassEmbeddedMajorVersion}.x) must have the same major version to run the tests.`,
  );
}

/**
 * Major version of the installed `sass` and `sass-embedded` packages; CI also runs the suite against Sass 2.
 * @type {number}
 */
export default sassMajorVersion;
