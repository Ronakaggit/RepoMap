# RepoMap

Explore the local imports in a JavaScript, TypeScript or Python project. Everything runs in the browser. No package installation or remote processing.

[Open the live demo](https://ronakaggit.github.io/RepoMap/) · [Download the source](https://github.com/Ronakaggit/RepoMap/archive/refs/heads/main.zip)

## Try a sample without sharing your files

[Open the demo](https://ronakaggit.github.io/RepoMap/). Select **Load demo**, then **Cycles only**. Select `store.ts` to see its connection to `cache.ts`. Each imports the other. Choose **Overview** to return to the graph.

If the result differs, [report a bug](https://github.com/Ronakaggit/RepoMap/issues/new?template=bug_report.md) with a fictional example. Keep real logs, credentials and private paths out of public issues. For security concerns, follow [SECURITY.md](SECURITY.md).

## Start

For offline use, extract the ZIP and open **index.html** in Edge or Chrome. The demo contains a circular dependency between store.ts and cache.ts. Select either node to inspect imports and callers. Choose Overview to return, or Choose folder to analyze a local source tree. The folder picker may call this an upload. The app reads selected files locally.

Search filters the file list and graph. Use Cycles only to narrow results, the arrow buttons to change pages, and Overview to reset filters. A new scan can be cancelled without losing the last complete report. Use zoom and scroll to navigate. Orange nodes indicate a strongly connected group or self-import. A cycle is worth inspecting but does not necessarily mean your build is broken.

## Scope

- Resolves common relative JS/TS imports, re-exports, literal require and dynamic import calls, Python imports relative to the selected root and simple package-relative imports.
- Uses text patterns. Comments, strings, aliases, multiline imports, conditional code, Python package exports and custom resolution can lead to missing or extra edges. No execution or build configuration evaluation.
- Skips common dependency, generated and hidden directories. Limits are 10,000 source files, 2 MiB per file, 128 MiB per scan and 100,000 distinct import references across files. Larger projects should be scanned by subfolder. Browser enumeration may take time on big trees.
- Graph view shows up to 60 files and 200 edges per page. Cross-page edges appear when you select a file. Skipped source files mark JSON reports as partial. PNG and SVG export the current diagram. JSON contains paths, links, cycle groups, levels and unresolved relative JS imports for all scanned files. Review file names before sharing.

## Development

Run `node --test test.js` on Node.js 22+. Open the demo and verify that all three exports work after UI changes. MIT licensed.
