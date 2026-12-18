import { info } from "sass";

/**
 * Major version of the installed `sass` package; CI also runs the suite against Sass 2.
 * @type {number}
 */
export default Number(info.split("\t")[1].split(".")[0]);
