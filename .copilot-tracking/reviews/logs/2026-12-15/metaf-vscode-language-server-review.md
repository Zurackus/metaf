<!-- markdownlint-disable-file -->
# Review: metaf VS Code Language Server

## Executive Summary

* Assessment: The full task was implemented and packaged, but four material requirements are not fully met.
* Why this matters: The accepted findings identify where extension parsing, navigation, completion, and highlighting still diverge from the approved `.af` editing experience.
* Review execution: Complete
* Assessed outcome: Defects found
* Validation coverage: The implementation record cites TypeScript compilation, five tests, an LSP smoke test, VSIX packaging, and `Razeth.af` analysis. The comparison accepted those checks for the behaviors they cover and identified their remaining blind spots.
* Confidence and limitations: The review is read-only and standard-depth. Full VirindiTank expression semantics and Marketplace publication are outside the approved plan.

The assessed outcome is the evidence-based review result. Parent Decision Record contains the final route decisions and next actions.

## What You May Not Know

The extension's reported validation confirms that the server starts and publishes diagnostics, but the analyzer's navigation checks and the editor grammar do not yet provide parity with the current metaf parser in important cases. The VSIX can therefore appear fully healthy while malformed nav content, legal state names, and expression highlighting produce incomplete editor behavior.

## Findings and Proposed Routes

<!-- rpi:review id=RV-001 -->
### RV-001 [High]: Navigation syntax is only partially validated

The analyzer verifies that a navigation node has a known prefix, but it does not validate the node's required arguments, type combinations, transform content, or `follow` cardinality. Files that the converter will reject can therefore look clean in VS Code.

* Related scope: `P01-T01`
* Expected behavior: Navigation blocks, node parameters, `flw` restrictions, and optional `EmbedNav` transform values are checked with the current metaf grammar before VS Code presents the file as structurally valid.
* Observed behavior and evidence: `vscode-extension/src/server/analyzer.ts` accepts any one-tab line beginning with a recognized nav node and returns from the `inNav` branch without parsing its parameters. The same analyzer treats an `EmbedNav` third parameter as any brace string and never validates the required seven doubles. By contrast, `project/Core/RegexPlus.cs` defines exact signatures for `flw`, `pnt`, `prt`, `rcl`, `pau`, `cht`, `vnd`, `ptl`, `tlk`, `chk`, `jmp`, and `ENavXF`; `project/Navigation/Nav.cs` additionally enforces `follow`/`flw` behavior.
* Impact: A user can save or continue editing malformed navigation input with no relevant diagnostic and discover the error only through later conversion.
* Resolution condition: The analyzer reports errors for malformed nav-node arguments, forbidden `flw` nodes on non-follow routes, missing/additional `flw` requirements for follow routes, and non-seven-number transform strings, with focused tests for each category.
* Proposed destination: `rpi-implement`
* Smallest useful next action: Extend the shared analyzer's navigation and `EmbedNav` validation to match the C# regex and `Nav` contracts, then add regression tests.

<!-- rpi:review id=RV-002 -->
### RV-002 [Medium]: State navigation fails for legal names containing spaces

The metaf string grammar permits arbitrary text, including spaces, inside state names. The language server's navigation helpers only recover a single alphanumeric/underscore/hyphen word at the cursor, so Go to Definition and Find All References cannot locate many legal state names.

* Related scope: `P02-T01`
* Expected behavior: Every valid state definition and reference can participate in definition and reference navigation.
* Observed behavior and evidence: `project/Core/RegexPlus.cs` defines state names with the general metaf `_S` string grammar, and `vscode-extension/src/server/analyzer.ts` records full definition/reference ranges such as `Hello World`. However, `wordAt` in the same file returns only `Hello` or `World`; `vscode-extension/src/server/server.ts` then requires that partial word to equal the analyzer's full symbol name before returning definitions or references.
* Impact: Go to Definition and Find All References silently return nothing for valid names such as `{Hunting Town}`, reducing the advertised language-server functionality for ordinary descriptive state names.
* Resolution condition: Definition and reference requests locate the enclosing analyzer symbol range rather than a tokenized word, with protocol tests covering at least one state name containing whitespace.
* Proposed destination: `rpi-implement`
* Smallest useful next action: Resolve symbols by cursor containment in analyzer ranges and add LSP definition/reference tests for a spaced state name.

<!-- rpi:review id=RV-003 -->
### RV-003 [Medium]: Completion is not contextual inside nested containers

Inside an `All`, `Any`, or `DoAll` body, completion offers both condition and action operations. This conflicts with the editor's promise of contextual completion and can repeatedly offer syntax-invalid choices.

* Related scope: `P02-T02`
* Expected behavior: Condition containers offer condition operations, and action containers offer action operations; completion after `IF:` or `DO:` remains context-appropriate.
* Observed behavior and evidence: `vscode-extension/src/server/server.ts` returns only the matching kind for same-line `IF:` and `DO:`, but its fallback for two-or-more-tab-indented lines calls `completionItems(undefined)`, which exposes every condition and action. `vscode-extension/src/server/server.test.ts` does not exercise completion behavior.
* Impact: Users are invited to insert action keywords inside conditions or condition keywords inside actions, creating avoidable diagnostics.
* Resolution condition: Nested completion lists are derived from whether the active container belongs to a condition or action, and tests assert that each context excludes the opposite operation family.
* Proposed destination: `rpi-implement`
* Smallest useful next action: Use the document analyzer's container context for completion and add protocol-level condition/action completion assertions.

<!-- rpi:review id=RV-004 -->
### RV-004 [Medium]: Expression functions do not receive the advertised highlighting inside strings

The extension documentation and grammar advertise known-expression-function highlighting, but the TextMate `string` scope consumes all brace-string contents, including expressions, without including the expression-function rule.

* Related scope: `P03-T01`
* Expected behavior: Known VirindiTank/UtilityBelt function names inside `Expr`, `DoExpr`, `ChatExpr`, and other string-backed expressions receive syntax coloring comparable to the Notepad++ language definition.
* Observed behavior and evidence: `vscode-extension/README.md` lists known expression function highlighting. `vscode-extension/syntaxes/metaf.tmLanguage.json` defines `#expressionFunction`, but its `#string` rule only permits escape patterns, so nested `getvar[...]` and similar names remain ordinary `string.quoted.braces.metaf` text.
* Impact: One of the main visual typo-detection aids is absent precisely where expression errors are entered.
* Resolution condition: Expression-bearing brace strings include nested function/operator/number grammar scopes, and a grammar-level fixture or documented scope inspection confirms recognized functions are highlighted inside braces.
* Proposed destination: `rpi-implement`
* Smallest useful next action: Add the expression function and related expression patterns to the brace-string repository, then validate a representative `Expr` line.

## Parent Decision Record

### Current Disposition

* Based on events: RD-001, RD-002, RD-003, RD-004, RD-005, RD-006, RD-007, RD-008, RD-009
* Review execution: Complete
* Final outcome: Defects found; one high and three medium implementation defects remain
* Finding decisions and next actions: RV-001 through RV-004 accepted for a single `/rpi-implement` remediation handoff
* Decisions still needed: None

This summary is derived from Decision History, not a second decision record.

### Decision History

| Event | Subject | Decision source | Status or value | Proposed destination | Final destination | Owner | More information needed | Smallest next action | Rationale |
|---|---|---|---|---|---|---|---|---|---|
| RD-001 | participation | system | user-owned | none | none | user | none | Review each actionable finding after comparison | Standalone review with no automatic RPI parent. |
| RD-002 | RV-001 | user | accepted | rpi-implement | rpi-implement | implementation | none | Complete nav-node, follow-route, and EmbedNav transform parity with tests | Navigation false negatives can undermine the editor's syntax-detection purpose. |
| RD-003 | RV-002 | user | accepted | rpi-implement | rpi-implement | implementation | none | Resolve symbols by analyzer range containment and add spaced-state LSP tests | Symbol navigation should work for every state name the metaf grammar accepts. |
| RD-004 | RV-003 | user | accepted | rpi-implement | rpi-implement | implementation | none | Derive nested completion from the active condition/action container and test both contexts | Contextual completion should not recommend syntax-invalid operation families. |
| RD-005 | RV-004 | user | accepted | rpi-implement | rpi-implement | implementation | none | Nest expression-function scopes inside brace strings and verify a representative expression | The advertised visual typo-detection benefit should be present where expressions are written. |
| RD-006 | walkthrough | user | completed | none | none | user | none | Continue from the accepted finding set | All four actionable findings were decided in one-item order; four decided and zero remaining. |
| RD-007 | execution | system | Complete | none | none | review parent | none | Close the comparison | Every in-scope marker, requirement, update, validation claim, blocker, and follow-up was assessed. |
| RD-008 | outcome | system | Defects found | rpi-implement | rpi-implement | implementation | none | Remediate RV-001 through RV-004 | A complete implementation contains material, checkable gaps against the accepted plan. |
| RD-009 | continuation | user | accepted | rpi-implement | rpi-implement | user/implementation | none | Run `/rpi-implement` with this review record as the accepted remediation input | All accepted findings share the same destination and can be addressed as one implementation follow-up. |

## Validation Evidence

| Command | Scope | Status | Summary |
|---|---|---|---|
| `npm.cmd test` | `vscode-extension` | Passed (supplied evidence) | Implementation record reports 5/5 tests, including analyzer fixtures and an LSP diagnostics/hover smoke test. |
| `npm.cmd run package` | `vscode-extension` | Passed (supplied evidence) | Implementation record reports a 10-file VSIX of about 192 KB with bundled client and server entry points. |
| `Razeth.af` analysis | Sample compatibility | Passed with expected diagnostics (supplied evidence) | Implementation record reports 81 migration/current-syntax diagnostics. This does not cover the navigation false negatives in RV-001. |
| VS Code UI interaction | Extension host | Unavailable | No supplied validation opened the generated VSIX in a real VS Code extension host or verified actual syntax scopes/completion interaction. |

## Risks, Blockers, and Residual Work

* Blockers: None.
* Remaining active work: No unchecked plan markers remain; four implementation defects were accepted for a later `/rpi-implement`.
* Residual work: Shared grammar generation, full expression semantics, and possible Marketplace publication remain distinct follow-up work; they were not converted into defects.

## Review Record

### Scope and Evidence

* Task ID: metaf-vscode-language-server
* Review date: 2026-12-15
* Review scope: Full task
* Assessed boundary: All completed `P01` through `P03-T03` requirements, implementation-time plan update, validation claims, remaining/follow-up work, extension source, tests, and packaged VSIX.
* Review depth and provenance: standard; default because the user did not request deep review
* Candidate identity: completed metaf VS Code language-server implementation and generated VSIX from the 2026-12-15 plan
* Review execution: Complete
* Helper use: None
* Plan: .copilot-tracking/plans/2026-12-15/metaf-vscode-language-server-plan.md
* Plan critique: skipped; no critique was requested or present
* Changes: .copilot-tracking/changes/2026-12-15/metaf-vscode-language-server-changes.md
* Other evidence considered: vscode-extension source, tests, package manifest, generated VSIX, README, launch/task configuration, and Razeth.af

### Opening Review State

* Interpreted review goal: Compare the completed extension against every material requirement in the approved full plan and determine executable follow-up routes.
* Review scope: Full task
* Evidence readiness: Plan and changes record are complete; source, tests, configuration, documentation, sample file, and VSIX are available.
* Acceptance basis: Each task's Goals, Requirements, Details, Dependencies, and user decisions in the plan, plus the implementation record.
* First comparison boundary: Analyze grammar behavior and diagnostics, LSP contracts, extension packaging, documentation, and claimed validation.
* Active read-only boundaries: Review writes only this record and does not mutate implementation, plan, research, or changes evidence.
* Authority: the review parent compares evidence and writes findings; final outcome, route dispositions, and continuation are recorded in Parent Decision Record
* Initial blockers: None

### Acceptance and Change Coverage

| Requirement or scope | Implementation and validation evidence | Assessment | Finding or rationale |
|---|---|---|---|
| `P01-T01` analyze current syntax, parameters, nesting, symbols, and references | `vscode-extension/src/server/analyzer.ts`; C# grammar and Nav parser; analyzer/sample tests | Gap | RV-001: nav-node and transform grammar is incomplete. Other stated analyzer capabilities are present. |
| `P01-T02` focused parser tests | `vscode-extension/src/server/analyzer.test.ts` and sample fixture | Met | Canonical, malformed, duplicate, unresolved-reference, nesting, and legacy-sample cases are covered, although the missing RV-001 cases were not anticipated. |
| `P02-T01` diagnostics, definitions, references, and hover | `vscode-extension/src/server/server.ts`; LSP smoke test | Gap | RV-002: valid spaced state names cannot be resolved by symbol navigation. Diagnostics and hover transport are otherwise present. |
| `P02-T02` contextual completion | Completion handlers in `vscode-extension/src/server/server.ts` | Gap | RV-003: nested completion exposes the wrong operation family. Same-line `IF:`/`DO:` completion is contextual. |
| `P03-T01` syntax grammar and VS Code packaging | TextMate grammar, language config, client, package manifest, generated VSIX | Gap | RV-004: expression functions are not highlighted inside the enclosing brace-string scope. Language registration and packaged entry points are present. |
| `P03-T02` development and user workflow | `vscode-extension/README.md`, root `README.md`, `.vscode` tasks and launch configuration | Met | Installation, F5 workflow, build/test/package commands, architecture, and limits are documented. |
| `P03-T03` build, test, sample, package validation | Changes record validation table and produced VSIX | Met | Supplied evidence demonstrates compilation, five passing tests, protocol smoke behavior, package generation, and sample analysis. UI-level checks were not supplied and are recorded as unavailable. |
| Initial plan establishment and scope reconciliation | Plan and changes record implementation-time plan update | Met | The user-approved long-term architecture was converted into explicit phases; no subsequent divergent requirement change or unresolved pause was introduced. |

### Critique and Follow-Up Assessment

* Latest critique dispositions: No critique ran.
* Material revisions: The initial plan was an implementation-ready conversion of the approved request. The current plan, source, changes record, and final status are reconciled.
* Dependent-work pause assessment: No early resumption or dependent-work gap was found.
* Justification assessment: The TypeScript analyzer is justified by the unavailable .NET SDK and recorded plan risk. The current limitations do not justify the navigation, symbol-range, completion, or grammar gaps in RV-001 through RV-004.

| Follow-up item | Why outside immediate scope | Owner or next action | Assessment and route |
|---|---|---|---|
| Shared grammar generation | Cross-language grammar generation was not required for the first VSIX | Task owner may schedule later | Distinct residual work; not one of the demonstrated defects. |
| Full expression semantics | Existing metaf treats expression strings as opaque | Task owner may schedule later after base extension stabilizes | Distinct residual work; remains outside this review's acceptance scope. |
| Marketplace/VSIX publication | Initial goal was local use and a package, not distribution | User chooses when to publish | Distinct follow-up; local VSIX packaging is complete. |

Unresolved plan follow-up items remain distinct follow-up work.

### Reviewer Self-Check

* [x] Every supplied requirement, acceptance criterion, in-scope marker, material update, validation result, blocker, remaining item, and plan follow-up has an assessment or explicit gap.
* [x] Findings are substantive, evidence-grounded, severity-graded, and use stable `RV-xxx` IDs with expected and observed behavior, a resolution condition, and one proposed route each.
* [x] Execution status, assessed outcome, validation coverage, limitations, and proposed routes are complete and internally consistent.
* [x] The summary is scoped and advisory, findings keep their supporting context together, and acceptance coverage distinguishes demonstrated gaps from unassessed behavior.
* [x] Standard review completely assessed the material boundary while omitting restatement, cosmetic feedback, exhaustive strengths, low-impact suggestions, and continual narration; deep review remained inside the supplied boundary.
* [x] The review did not mutate source, the plan, critique, research, or changes record, wrote only this record, verified cited evidence before recording a finding, and counted a requirement consistent only from a cited location.
* Checked boundary: full plan, changes record, source, tests, packaging, sample, and documentation
* Missing or limited evidence: Real VS Code UI installation and visual scope/completion interaction were not included; this does not prevent verification of RV-001 through RV-004 from static contracts, but actual theme/interaction appearance remains unassessed.
