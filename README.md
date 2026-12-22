# RepoMap

Explore the local imports in a JavaScript, TypeScript or Python project. Everything runs in the browser. No package installation or remote processing.

[Open the live demo](https://ronakaggit.github.io/RepoMap/) · [Download the source](https://github.com/Ronakaggit/RepoMap/archive/refs/heads/main.zip)

## Start

For offline use, extract the ZIP and open **index.html** in Edge or Chrome. The demo contains a circular dependency between store.ts and cache.ts. Select either node to inspect imports and callers. Choose Overview to return, or Choose folder to analyze a local source tree. The folder picker may call this an upload. The app reads selected files locally.

Search filters the file list. Use zoom and scroll to navigate. Orange nodes indicate a strongly connected group or self-import. A cycle is worth inspecting but does not necessarily mean your build is broken.

## Scope

- Resolves common relative JS/TS imports, re-exports, literal require and dynamic import calls, Python imports relative to the selected root and simple package-relative imports.
- Uses text patterns. Comments, strings, aliases, multiline imports, conditional code, Python package exports and custom resolution can lead to missing or extra edges. No execution or build configuration evaluation.
- Skips common dependency, generated and hidden directories. Limits are 400 source files, 512,000 bytes per file and 12 MB per scan. Larger projects should be scanned by subfolder. Browser enumeration may take time on big trees.
- Graph view shows up to 60 files and 200 edges at once. PNG and SVG export the current diagram. JSON contains paths, links, cycle groups, levels and unresolved relative JS imports for all scanned files. Review file names before sharing.

## Development

Run `node --test test.js` on Node.js 22+. Open the demo and verify that all three exports work after UI changes. MIT licensed.
