import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import url from "node:url";

import webpack from "webpack";

import { getImplementationsAndAPI } from "./helpers/index.js";

const loaderPath = url.fileURLToPath(
  new URL("../src/index.js", import.meta.url),
);

/**
 * @param {string} dir project directory
 * @param {import("../src/utils.js").LoaderOptions} options loader options
 * @returns {Promise<string>} the compiled CSS
 */
function build(dir, options) {
  const compiler = webpack({
    mode: "development",
    devtool: false,
    context: dir,
    entry: "./style.scss",
    output: { path: path.join(dir, "dist") },
    cache: { type: "filesystem", cacheDirectory: path.join(dir, ".cache") },
    module: {
      rules: [
        {
          test: /\.scss$/,
          type: "asset/source",
          use: [{ loader: loaderPath, options }],
        },
      ],
    },
  });

  return new Promise((resolve, reject) => {
    compiler.run((error, stats) => {
      compiler.close((closeError) => {
        if (error || closeError) {
          reject(error || closeError);
          return;
        }

        if (stats.hasErrors()) {
          reject(new Error(stats.toString("errors-only")));
          return;
        }

        const module = [...stats.compilation.modules].find(
          (item) => item.resource && item.resource.endsWith("style.scss"),
        );

        resolve(module.originalSource().source().toString());
      });
    });
  });
}

const cases = [
  {
    title: "@use",
    file: "_vars.scss",
    code: '@use "vars";\na { width: vars.$val; }',
  },
  {
    title: "@import",
    file: "_vars.scss",
    code: '@import "vars";\na { width: $val; }',
  },
  {
    title: "@use with an extension",
    file: "_vars.scss",
    code: '@use "vars.scss";\na { width: vars.$val; }',
  },
  {
    title: "@use of an index file",
    file: "vars/_index.scss",
    code: '@use "vars";\na { width: vars.$val; }',
  },
];

describe("loadPaths with the filesystem cache", () => {
  for (const { name, implementation, api } of getImplementationsAndAPI()) {
    for (const { title, file, code } of cases) {
      it(`should rebuild when a partial is added to an earlier load path ('${name}', '${api}' API, ${title})`, async (t) => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sass-loader-"));

        t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

        fs.mkdirSync(path.join(dir, "first", "vars"), { recursive: true });
        fs.mkdirSync(path.join(dir, "second"));
        fs.writeFileSync(path.join(dir, "second", "_vars.scss"), "$val: 1px;");
        fs.writeFileSync(path.join(dir, "style.scss"), code);

        const options = {
          implementation,
          api,
          sassOptions: {
            loadPaths: [path.join(dir, "first"), path.join(dir, "second")],
            silenceDeprecations: ["import"],
          },
        };

        t.assert.match(await build(dir, options), /width: 1px/);

        fs.writeFileSync(path.join(dir, "first", file), "$val: 2px;");

        t.assert.match(await build(dir, options), /width: 2px/);
      });
    }
  }
});
