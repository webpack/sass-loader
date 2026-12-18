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
 * @returns {Promise<{ css: string, warnings: string[] }>} the compiled CSS and warnings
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

        resolve({
          css: module.originalSource().source().toString(),
          warnings: stats.compilation.warnings.map(
            (warning) => warning.message,
          ),
        });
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
  {
    title: "@use with an upper-case extension",
    file: "_vars.SCSS.sass",
    fallback: "_vars.SCSS.scss",
    code: '@use "vars.SCSS" as vars;\na { width: vars.$val; }',
  },
  {
    title: "@use of a percent-encoded URL",
    file: "_v\u00E4rs.scss",
    fallback: "_v\u00E4rs.scss",
    code: '@use "v\u00E4rs" as vars;\na { width: vars.$val; }',
  },
  {
    title: "@use with a query and a fragment",
    file: "_vars.scss",
    code: '@use "vars?theme=x#top" as vars;\na { width: vars.$val; }',
  },
];

/**
 * @param {import("node:test").TestContext} t test context
 * @returns {string} a project directory with `first/` and `second/` load paths
 */
function createProject(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sass-loader-"));

  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  fs.mkdirSync(path.join(dir, "first", "vars"), { recursive: true });
  fs.mkdirSync(path.join(dir, "second"));

  return dir;
}

describe("loadPaths with the filesystem cache", () => {
  for (const { name, implementation, api } of getImplementationsAndAPI()) {
    for (const { title, file, fallback = "_vars.scss", code } of cases) {
      it(`should rebuild when a partial is added to an earlier load path ('${name}', '${api}' API, ${title})`, async (t) => {
        const dir = createProject(t);

        fs.writeFileSync(path.join(dir, "second", fallback), "$val: 1px;");
        fs.writeFileSync(path.join(dir, "style.scss"), code);

        const options = {
          implementation,
          api,
          sassOptions: {
            loadPaths: [path.join(dir, "first"), path.join(dir, "second")],
            silenceDeprecations: ["import"],
          },
        };

        t.assert.match((await build(dir, options)).css, /width: 1px/);

        // No semicolon, so the content is valid in both syntaxes
        fs.writeFileSync(path.join(dir, "first", file), "$val: 2px");

        const { css, warnings } = await build(dir, options);

        t.assert.match(css, /width: 2px/);
        t.assert.deepStrictEqual(warnings, []);
      });
    }

    it(`should rebuild when a partial is added to an earlier relative SASS_PATH entry ('${name}', '${api}' API)`, async (t) => {
      const dir = createProject(t);
      const { SASS_PATH } = process.env;

      t.after(() => {
        if (typeof SASS_PATH === "undefined") {
          delete process.env.SASS_PATH;
        } else {
          process.env.SASS_PATH = SASS_PATH;
        }
      });

      process.env.SASS_PATH = [
        path.relative(process.cwd(), path.join(dir, "first")),
        path.relative(process.cwd(), path.join(dir, "second")),
      ].join(path.delimiter);

      fs.writeFileSync(path.join(dir, "second", "_vars.scss"), "$val: 1px;");
      fs.writeFileSync(
        path.join(dir, "style.scss"),
        '@use "vars";\na { width: vars.$val; }',
      );

      const options = { implementation, api };

      t.assert.match((await build(dir, options)).css, /width: 1px/);

      fs.writeFileSync(path.join(dir, "first", "_vars.scss"), "$val: 2px;");

      const { css, warnings } = await build(dir, options);

      t.assert.match(css, /width: 2px/);
      t.assert.deepStrictEqual(warnings, []);
    });
  }
});
