# metaf Language Support for VS Code

This extension makes `.af` files a first-class VS Code language. It combines a TextMate grammar for immediate coloring with an incremental language server for structural analysis and editor features.

## Features

* Automatic `.af` language detection.
* Highlighting for comments, strings, conditions, actions, navigation nodes, operators, numbers, and known expression functions.
* Tab-aware diagnostics for states, rules, nested operations, argument counts, argument types, duplicate definitions, and unresolved references.
* Completion for condition/action operations and navigation modes.
* Hover signatures and descriptions for metaf operations.
* Go to Definition and Find All References for states and navigation tags.
* Document symbols for states and nav definitions.
* Explicit migration diagnostics for legacy `NAVDATA:` blocks.

## Install for local use

From the `vscode-extension` directory:

```powershell
npm.cmd install
npm.cmd run bundle
```

Open this repository in VS Code, select **Run metaf Extension**, and press F5. The extension development window will activate the language server whenever an `.af` file opens.

## Build and test

```powershell
Set-Location vscode-extension
npm.cmd test
```

The tests include a protocol-level language-server smoke test and use `Razeth.af` as a compatibility fixture. Its legacy `NAVDATA:` and unbraced `ChatMatch` forms are intentionally reported as migration diagnostics rather than crashing the language service.

Create an installable VSIX with:

```powershell
npm.cmd run package
```

## Architecture

```text
VS Code
  |
  | Language Server Protocol
  v
TypeScript language server
  |
  +-- incremental document analysis
  +-- diagnostics
  +-- hover and completion
  +-- definitions, references, and symbols
```

The analyzer in `src/server/analyzer.ts` is independent of the converter. It does not create `.met` or `.nav` files and can analyze unsaved editor text.

## Current validation boundary

The server validates metaf structure, operation names, operation parameter shapes, navigation references, and state references. It treats VirindiTank expression contents as strings, consistent with the existing converter. Full expression parsing and function argument validation remain future work.

## Diagnostics in `Razeth.af`

The supplied sample represents an older `.af` form. The server reports:

* `NAVDATA:` should be migrated to expanded `NAV:` node syntax.
* `ChatMatch` patterns should be enclosed in `{ }`.
* Navigation tags such as `Recall-VDungeon` are outside the current literal grammar.

Those messages are deliberate and include the syntax expected by the current metaf parser.
