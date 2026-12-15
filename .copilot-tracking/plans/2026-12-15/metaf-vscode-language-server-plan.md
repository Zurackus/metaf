# Plan: metaf VS Code Language Server

## Metadata

* Implementation date: 2026-12-15
* Declared scope: Full plan
* Planning readiness: Ready
* Critique disposition: No critique requested

## Executive Summary

Deliver a VS Code extension with a language server for `.af` files. Reuse the metaf grammar as the source of truth where practical, provide live diagnostics and editor intelligence, and preserve a clear migration path for legacy `.af` files such as `Razeth.af`.

## User Decisions and Requirements

* The user approved the long-term language-server architecture.
* `Razeth.af` is the primary validation fixture.
* Tabs remain semantically significant.
* Known legacy syntax may be diagnosed explicitly rather than silently accepted as current syntax.

## Goals

* Register `.af` as a first-class VS Code language.
* Keep incremental parsing and diagnostics independent from conversion output.
* Provide completions, hover, definitions, and references on top of parser results.
* Package and document a reproducible local development workflow.

## Non-Goals

* Validating VirindiTank expression semantics beyond known function-name and delimiter checks in the initial implementation.
* Modifying the supplied `Razeth.af` or generated `.met` file.
* Publishing the extension to the Marketplace.

## Plan

<!-- rpi:phase id=P01 -->
## Phase 1: Grammar and semantic model

- [x] `P01` Complete the grammar and semantic model

  <!-- rpi:task id=P01-T01 -->
  - [x] `P01-T01` Add a shared `.af` analysis module
    * Goals: Parse current metaf documents incrementally and preserve enough range data for LSP features.
    * Requirements: Detect comments, strings, states, rules, condition/action operations, nav blocks, parameters, nesting, duplicate symbols, missing state references, and missing nav references.
    * Details: Build from the keywords and argument shapes in `project/Core/RegexPlus.cs`; support `Razeth.af` as a validation input and emit actionable legacy-format diagnostics.
    * References: `project/Core/RegexPlus.cs`, `project/Model/Meta.cs`, `project/Model/Rule.cs`, `Razeth.af`
    * Dependencies: None
    * Guidance: The reusable analyzer is `vscode-extension/src/server/analyzer.ts`; it returns diagnostics, definitions, and references without invoking conversion.

  <!-- rpi:task id=P01-T02 -->
  - [x] `P01-T02` Add focused parser tests
    * Goals: Protect canonical behavior and intentional legacy diagnostics.
    * Requirements: Cover a valid state/rule/nav document, malformed indentation and parameters, duplicate definitions, unresolved references, and `Razeth.af`.
    * Details: Tests should exercise the reusable analyzer rather than VS Code UI.
    * References: `project/Core/RegexPlus.cs`, `Razeth.af`
    * Dependencies: `P01-T01`
    * Guidance: Run `npm.cmd test` from `vscode-extension`.

<!-- rpi:phase id=P02 -->
## Phase 2: Language server features

- [x] `P02` Complete language server capabilities

  <!-- rpi:task id=P02-T01 -->
  - [x] `P02-T01` Implement LSP diagnostics and symbols
    * Goals: Publish parser diagnostics and expose state/nav definitions and references.
    * Requirements: Run on open/change, return stable line and character ranges, and provide definitions plus hover data.
    * Details: Use the shared analysis result and avoid invoking the converter or writing files.
    * References: `P01-T01`
    * Dependencies: `P01-T01`
    * Guidance: `vscode-extension/src/server/server.ts` is the LSP entry point and publishes analyzer diagnostics plus definition/reference/symbol features.

  <!-- rpi:task id=P02-T02 -->
  - [x] `P02-T02` Implement completion and diagnostics UX
    * Goals: Make editing practical for conditions, actions, nav modes, and structure labels.
    * Requirements: Offer contextual keyword completions and useful messages for known operation mistakes.
    * Details: Include completion details from operation signatures and keep completion case-sensitive to match metaf.
    * References: `project/Core/RegexPlus.cs`, `project/Core/FileOutputStrings.cs`
    * Dependencies: `P02-T01`
    * Guidance: Completion and hover are sourced from the shared operation table in `vscode-extension/src/server/analyzer.ts`.

<!-- rpi:phase id=P03 -->
## Phase 3: VS Code integration

- [x] `P03` Complete VS Code integration and delivery

  <!-- rpi:task id=P03-T01 -->
  - [x] `P03-T01` Package the extension and syntax grammar
    * Goals: Start the server when `.af` opens and provide immediate TextMate coloring.
    * Requirements: Register `.af`, comments, bracket/string behavior, indentation folding, and a Notepad++-equivalent syntax grammar.
    * Details: Use a normal VS Code extension layout and include source maps for debugging.
    * Dependencies: `P02-T01`, `P02-T02`

  <!-- rpi:task id=P03-T02 -->
  - [x] `P03-T02` Document development and user workflows
    * Goals: Explain installation, F5 development, commands, diagnostics, and limitations.
    * Requirements: Document the language-server architecture, local build steps, and the distinction between grammar, diagnostics, and expression semantics.
    * References: `README.md`, `releases/metaf_v0.7.3.4/metafREADME.af`
    * Dependencies: `P03-T01`

  <!-- rpi:task id=P03-T03 -->
  - [x] `P03-T03` Build and validate the extension
    * Goals: Produce repeatable evidence that the extension compiles and the analyzer handles canonical and sample files.
    * Requirements: Run the TypeScript build and parser tests, record output, and report expected diagnostics for `Razeth.af`.
    * Dependencies: `P01-T02`, `P03-T02`

## Risks

| Risk | Affected tasks | Mitigation |
|---|---|---|
| Existing parser is conversion-oriented and stops at the first error | `P01-T01`, `P02-T01` | Keep the initial analyzer independent and error-tolerant; later replace internals with a reusable C# parser if desired. |
| `Razeth.af` predates current grammar | `P01-T02`, `P03-T03` | Treat the sample as a fixture for clear compatibility diagnostics, not as invalid UI behavior. |
| Expression strings are opaque in current metaf | `P02-T02` | Limit semantic diagnostics to functions and delimiters; track full expression parsing as follow-up. |

## Follow-Up Items

* Replace or generate the TypeScript operation tables from a shared machine-readable grammar to eliminate drift with C#.
* Add full VirindiTank expression parsing, function signatures, and argument-count validation.
* Consider publishing a VSIX or Marketplace package after review.
