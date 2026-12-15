import { Position, Range } from 'vscode-languageserver';

export type OperationKind = 'condition' | 'action';
export type SymbolKind = 'state' | 'nav';

export interface MetafDiagnostic {
    range: Range;
    severity: 'error' | 'warning';
    message: string;
    code: string;
}

export interface MetafSymbol {
    kind: SymbolKind;
    name: string;
    range: Range;
}

export interface MetafReference {
    kind: SymbolKind;
    name: string;
    range: Range;
}

export interface AnalysisResult {
    diagnostics: MetafDiagnostic[];
    definitions: MetafSymbol[];
    references: MetafReference[];
}

export interface OperationInfo {
    name: string;
    kind: OperationKind;
    signature: string;
    description: string;
    parameterCount: number;
    container: boolean;
}

export const conditionOperations = [
    ['Never', '', 'True never.'],
    ['Always', '', 'True always.'],
    ['All', '', 'True when all nested conditions are true.'],
    ['Any', '', 'True when any nested condition is true.'],
    ['ChatMatch', '{pattern}', 'Matches a chat-window message.'],
    ['MainSlotsLE', 'count', 'Checks the remaining main inventory slots.'],
    ['SecsInStateGE', 'seconds', 'Checks time spent in the current state.'],
    ['NavEmpty', '', 'True when the current nav route is empty.'],
    ['Death', '', 'True after character death.'],
    ['VendorOpen', '', 'True while a vendor is open.'],
    ['VendorClosed', '', 'True while a vendor is closed.'],
    ['ItemCountLE', 'count {item}', 'Checks an inventory count.'],
    ['ItemCountGE', 'count {item}', 'Checks an inventory count.'],
    ['MobsInDist_Name', 'count distance {name}', 'Counts matching mobs within range.'],
    ['MobsInDist_Priority', 'count distance priority', 'Counts priority mobs within range.'],
    ['NeedToBuff', '', 'True when buffs are needed.'],
    ['NoMobsInDist', 'distance', 'True when no mobs are within range.'],
    ['BlockE', 'hex-block', 'Checks the current landblock.'],
    ['CellE', 'hex-cell', 'Checks the current landcell.'],
    ['IntoPortal', '', 'True after entering a portal.'],
    ['ExitPortal', '', 'True after leaving a portal.'],
    ['Not', 'condition', 'Negates one following condition.'],
    ['PSecsInStateGE', 'seconds', 'Checks persistent state time.'],
    ['SecsOnSpellGE', 'seconds spell-id', 'Checks time on a spell.'],
    ['BuPercentGE', 'percent', 'Checks burden percentage.'],
    ['DistToRteGE', 'distance', 'Checks distance to the current route.'],
    ['Expr', '{expression}', 'Evaluates a VirindiTank expression.'],
    ['ChatCapture', '{pattern} {colors}', 'Matches and captures chat.']
] as const;

export const actionOperations = [
    ['None', '', 'Performs no action.'],
    ['SetState', '{state}', 'Changes to another state.'],
    ['Chat', '{text}', 'Sends text to chat.'],
    ['DoAll', '', 'Performs all nested actions.'],
    ['EmbedNav', 'tag {name} [{transform}]', 'Embeds a defined navigation route.'],
    ['CallState', '{state} {return-state}', 'Calls another state and preserves a return state.'],
    ['Return', '', 'Returns from a called state.'],
    ['DoExpr', '{expression}', 'Evaluates an expression.'],
    ['ChatExpr', '{expression}', 'Evaluates an expression and sends its result to chat.'],
    ['SetWatchdog', 'distance seconds {state}', 'Sets a movement watchdog.'],
    ['ClearWatchdog', '', 'Clears the movement watchdog.'],
    ['GetOpt', '{option} {variable}', 'Gets a VirindiTank option.'],
    ['SetOpt', '{option} {value}', 'Sets a VirindiTank option.'],
    ['CreateView', '{name} {xml}', 'Creates a VirindiTank view.'],
    ['DestroyView', '{name}', 'Destroys a named view.'],
    ['DestroyAllViews', '', 'Destroys all views.']
] as const;

const conditionParameterCounts = new Map<string, number>([
    ['Never', 0], ['Always', 0], ['All', 0], ['Any', 0], ['ChatMatch', 1],
    ['MainSlotsLE', 1], ['SecsInStateGE', 1], ['NavEmpty', 0], ['Death', 0],
    ['VendorOpen', 0], ['VendorClosed', 0], ['ItemCountLE', 2],
    ['ItemCountGE', 2], ['MobsInDist_Name', 3], ['MobsInDist_Priority', 3],
    ['NeedToBuff', 0], ['NoMobsInDist', 1], ['BlockE', 1], ['CellE', 1],
    ['IntoPortal', 0], ['ExitPortal', 0], ['Not', 0], ['PSecsInStateGE', 1],
    ['SecsOnSpellGE', 2], ['BuPercentGE', 1], ['DistToRteGE', 1],
    ['Expr', 1], ['ChatCapture', 2]
]);

const actionParameterCounts = new Map<string, number>([
    ['None', 0], ['SetState', 1], ['Chat', 1], ['DoAll', 0], ['EmbedNav', 2],
    ['CallState', 2], ['Return', 0], ['DoExpr', 1], ['ChatExpr', 1],
    ['SetWatchdog', 3], ['ClearWatchdog', 0], ['GetOpt', 2], ['SetOpt', 2],
    ['CreateView', 2], ['DestroyView', 1], ['DestroyAllViews', 0]
]);

const doublePattern = /^[+\-]?(?:(?:(?:[1-9]\d*|0)?\.(?:\d+)(?:[eE][+\-]?\d+)?)|(?:[1-9]\d*|0))$/;
const integerPattern = /^[+\-]?(?:[1-9]\d*|0)$/;
const hexPattern = /^[A-F0-9]{8}$/;
const literalPattern = /^[A-Za-z_][A-Za-z0-9_]*$/;

const parameterSchemas = new Map<string, string[]>([
    ['ChatMatch', ['string']], ['MainSlotsLE', ['integer']], ['SecsInStateGE', ['integer']],
    ['ItemCountLE', ['integer', 'string']], ['ItemCountGE', ['integer', 'string']],
    ['MobsInDist_Name', ['integer', 'double', 'string']], ['MobsInDist_Priority', ['integer', 'double', 'integer']],
    ['NoMobsInDist', ['double']], ['BlockE', ['hex']], ['CellE', ['hex']],
    ['PSecsInStateGE', ['integer']], ['SecsOnSpellGE', ['integer', 'integer']],
    ['BuPercentGE', ['integer']], ['DistToRteGE', ['double']], ['Expr', ['string']],
    ['ChatCapture', ['string', 'string']],
    ['SetState', ['string']], ['Chat', ['string']], ['EmbedNav', ['literal', 'string', 'string']],
    ['CallState', ['string', 'string']], ['DoExpr', ['string']], ['ChatExpr', ['string']],
    ['SetWatchdog', ['double', 'double', 'string']], ['GetOpt', ['string', 'string']],
    ['SetOpt', ['string', 'string']], ['CreateView', ['string', 'string']], ['DestroyView', ['string']]
]);

export const operations: OperationInfo[] = [
    ...conditionOperations.map(([name, signature, description]) => ({
        name, kind: 'condition' as const, signature, description,
        parameterCount: conditionParameterCounts.get(name) ?? 0,
        container: name === 'All' || name === 'Any' || name === 'Not'
    })),
    ...actionOperations.map(([name, signature, description]) => ({
        name, kind: 'action' as const, signature, description,
        parameterCount: actionParameterCounts.get(name) ?? 0,
        container: name === 'DoAll'
    }))
];

export const navigationNodes = ['flw', 'pnt', 'prt', 'rcl', 'pau', 'cht', 'vnd', 'ptl', 'tlk', 'chk', 'jmp'];
export const navigationTypes = ['circular', 'linear', 'once', 'follow'];

const navigationParameterSchemas = new Map<string, string[]>([
    ['flw', ['hex', 'string']],
    ['pnt', ['double', 'double', 'double']],
    ['prt', ['double', 'double', 'double', 'hex']],
    ['rcl', ['double', 'double', 'double', 'string']],
    ['pau', ['double', 'double', 'double', 'double']],
    ['cht', ['double', 'double', 'double', 'string']],
    ['vnd', ['double', 'double', 'double', 'hex', 'string']],
    ['ptl', ['double', 'double', 'double', 'double', 'double', 'double', 'integer', 'string']],
    ['tlk', ['double', 'double', 'double', 'double', 'double', 'double', 'integer', 'string']],
    ['chk', ['double', 'double', 'double']],
    ['jmp', ['double', 'double', 'double', 'double', 'string', 'double']]
]);

function range(line: number, start: number, end: number): Range {
    return { start: Position.create(line, start), end: Position.create(line, end) };
}

function diagnostic(line: number, start: number, end: number, message: string, code: string, severity: 'error' | 'warning' = 'error'): MetafDiagnostic {
    return { range: range(line, start, end), message, code, severity };
}

function leadingTabs(text: string): number {
    let count = 0;
    while (text[count] === '\t') {
        count++;
    }
    return count;
}

function hasLeadingSpacesAfterTabs(text: string): boolean {
    const tabs = leadingTabs(text);
    return text.slice(tabs, tabs + 1) === ' ';
}

function splitCodeAndComment(text: string): { code: string; unterminatedString?: number } {
    let inString = false;
    for (let index = 0; index < text.length; index++) {
        if (text[index] === '{') {
            if (inString && text[index + 1] === '{') {
                index++;
            } else if (!inString) {
                inString = true;
            }
        } else if (text[index] === '}') {
            if (inString && text[index + 1] === '}') {
                index++;
            } else if (inString) {
                inString = false;
            }
        } else if (!inString && text[index] === '~' && text[index + 1] === '~') {
            return { code: text.slice(0, index) };
        }
    }
    return { code: text, unterminatedString: inString ? text.lastIndexOf('{') : undefined };
}

function stringValues(text: string): string[] {
    const values: string[] = [];
    const expression = /\{((?:\{\{|\}\}|[^{}])*)\}/g;
    for (const match of text.matchAll(expression)) {
        values.push(match[1].replace(/\{\{/g, '{').replace(/\}\}/g, '}'));
    }
    return values;
}

function parameterTokens(text: string): string[] {
    const tokens: string[] = [];
    let index = 0;
    while (index < text.length) {
        while (/\s/.test(text[index] ?? '') && index < text.length) {
            index++;
        }
        if (index >= text.length) {
            break;
        }
        if (text[index] === '{') {
            let depth = 1;
            let token = '{';
            index++;
            while (index < text.length) {
                const current = text[index];
                token += current;
                if (current === '{' && text[index + 1] === '{') {
                    token += '{';
                    index += 2;
                    continue;
                }
                if (current === '}' && text[index + 1] === '}') {
                    token += '}';
                    index += 2;
                    continue;
                }
                index++;
                if (current === '}') {
                    depth--;
                    break;
                }
            }
            tokens.push(token);
            if (depth !== 0) {
                tokens.push('');
            }
        } else {
            const end = text.slice(index).search(/\s|$/);
            const length = end === -1 ? text.length - index : end;
            tokens.push(text.slice(index, index + length));
            index += length;
        }
    }
    return tokens;
}

function findFirstOccurrence(text: string, token: string): number {
    const index = text.indexOf(token);
    return index < 0 ? 0 : index;
}

function operationSignature(operation: OperationInfo): string {
    const parameters = operation.signature ? ` ${operation.signature}` : '';
    return `${operation.name}${parameters}`;
}

function validParameter(token: string, expectedType: string): boolean {
    const isString = /^\{(?:\{\{|\}\}|[^{}])*\}$/.test(token);
    return (
        (expectedType === 'string' && isString) ||
        (expectedType === 'integer' && integerPattern.test(token)) ||
        (expectedType === 'double' && doublePattern.test(token)) ||
        (expectedType === 'hex' && hexPattern.test(token)) ||
        (expectedType === 'literal' && literalPattern.test(token))
    );
}

function validateOperation(
    line: number,
    rawLine: string,
    code: string,
    expectedKind: OperationKind,
    operationStart: number,
    operationText: string,
    diagnostics: MetafDiagnostic[],
    references: MetafReference[]
): { name?: string; nextTabsExpected?: number } {
    const nameMatch = /^(\w+)/.exec(operationText);
    if (!nameMatch) {
        diagnostics.push(diagnostic(line, operationStart, code.trimEnd().length, `Expected a ${expectedKind} operation.`, 'operation-missing'));
        return {};
    }

    const name = nameMatch[1];
    const operation = operations.find(item => item.name === name);
    if (!operation) {
        const sameNameOtherKind = operations.some(item => item.name === name);
        const message = sameNameOtherKind
            ? `'${name}' is not a valid ${expectedKind} operation.`
            : `Unknown ${expectedKind} operation '${name}'.`;
        diagnostics.push(diagnostic(line, operationStart, operationStart + name.length, message, 'operation-unknown'));
        return {};
    }
    if (operation.kind !== expectedKind) {
        diagnostics.push(diagnostic(line, operationStart, operationStart + name.length, `'${name}' is a ${operation.kind} operation, not a ${expectedKind} operation.`, 'operation-kind'));
        return {};
    }

    const argumentText = operationText.slice(name.length);
    if (operation.name === 'Not') {
        const childText = argumentText.trimStart();
        const childStart = operationStart + operationText.indexOf(childText);
        validateOperation(line, rawLine, code, 'condition', childStart, childText, diagnostics, references);
        return { name, nextTabsExpected: 0 };
    }
    const tokens = parameterTokens(argumentText);
    const expected = operation.name === 'EmbedNav' && tokens.length === 3 ? 3 : operation.parameterCount;
    if (tokens.length !== expected) {
        diagnostics.push(diagnostic(
            line,
            operationStart,
            Math.max(operationStart + name.length, code.trimEnd().length),
            `${operationSignature(operation)} expects ${operation.parameterCount} parameter${operation.parameterCount === 1 ? '' : 's'}; found ${tokens.length}.`,
            'operation-parameters'
        ));
    }

    for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex++) {
        const token = tokens[tokenIndex];
        const tokenStart = rawLine.indexOf(token, operationStart);
        if (token === '{' || token === '') {
            diagnostics.push(diagnostic(line, operationStart, code.trimEnd().length, `Unterminated metaf string in '${name}'.`, 'string-unterminated'));
        }
        if (tokenStart >= 0 && token.startsWith('{') && !token.endsWith('}')) {
            diagnostics.push(diagnostic(line, tokenStart, Math.max(tokenStart + token.length, code.length), 'Metaf strings must end with `}`.', 'string-unterminated'));
        }
        const expectedType = parameterSchemas.get(operation.name)?.[tokenIndex];
        if (token && expectedType) {
            if (!validParameter(token, expectedType)) {
                diagnostics.push(diagnostic(
                    line,
                    Math.max(tokenStart, operationStart),
                    Math.max(tokenStart, operationStart) + token.length,
                    `'${token}' is not a valid ${expectedType} parameter for '${operation.name}'.`,
                    'parameter-type'
                ));
            }
        }
    }

    if (operation.name === 'EmbedNav' && tokens.length === 3) {
        const transform = stringValues(tokens[2])[0];
        const transformStart = rawLine.indexOf(tokens[2], operationStart + name.length);
        const components = transform?.trim().split(/\s+/).filter(Boolean) ?? [];
        if (components.length !== 7 || components.some(component => !doublePattern.test(component))) {
            diagnostics.push(diagnostic(
                line,
                Math.max(transformStart, operationStart),
                Math.max(transformStart, operationStart) + tokens[2].length,
                '`EmbedNav` transform must contain exactly seven space-separated doubles.',
                'nav-transform'
            ));
        }
    }

    if (operation.name === 'SetState' && tokens[0]?.startsWith('{')) {
        const value = stringValues(tokens[0])[0];
        if (value !== undefined) {
            const start = findFirstOccurrence(rawLine, value);
            references.push({ kind: 'state', name: value, range: range(line, start, start + value.length) });
        }
    }
    if ((operation.name === 'CallState' || operation.name === 'SetWatchdog') && tokens.length > 0) {
        for (const token of tokens) {
            const value = stringValues(token)[0];
            if (value === undefined) {
                continue;
            }
            const start = findFirstOccurrence(rawLine, value);
            references.push({ kind: 'state', name: value, range: range(line, start, start + value.length) });
        }
    }
    if (operation.name === 'EmbedNav' && tokens[0]) {
        const tag = tokens[0];
        const start = rawLine.indexOf(tag, operationStart + name.length);
        references.push({ kind: 'nav', name: tag, range: range(line, Math.max(start, operationStart), Math.max(start, operationStart) + tag.length) });
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(tag)) {
            diagnostics.push(diagnostic(line, Math.max(start, operationStart), Math.max(start, operationStart) + tag.length, `Navigation tag '${tag}' is not a current metaf literal; use letters, digits, and underscores without leading digits.`, 'nav-tag-literal'));
        }
    }

    return { name, nextTabsExpected: operation.container ? undefined : 0 };
}

function validateNavigationNode(
    line: number,
    rawLine: string,
    body: string,
    tabs: number,
    diagnostics: MetafDiagnostic[]
): { name?: string } {
    if (tabs !== 1) {
        diagnostics.push(diagnostic(line, 0, Math.max(tabs, 1), 'Navigation nodes must be indented with exactly one tab.', 'nav-node-indent'));
        return {};
    }
    const nodeMatch = /^(\w+)/.exec(body);
    if (!nodeMatch || !navigationNodes.includes(nodeMatch[1])) {
        diagnostics.push(diagnostic(line, tabs, rawLine.trimEnd().length, 'Expected a recognized navigation node.', 'nav-node'));
        return {};
    }
    const name = nodeMatch[1];
    const argumentStart = name.length;
    const tokens = parameterTokens(body.slice(argumentStart));
    const schema = navigationParameterSchemas.get(name) ?? [];
    if (tokens.length !== schema.length) {
        diagnostics.push(diagnostic(
            line,
            tabs,
            rawLine.trimEnd().length,
            `${name} expects ${schema.length} parameter${schema.length === 1 ? '' : 's'}; found ${tokens.length}.`,
            'nav-node-parameters'
        ));
    }
    tokens.forEach((token, index) => {
        const expectedType = schema[index];
        if (expectedType && !validParameter(token, expectedType)) {
            const start = rawLine.indexOf(token, tabs + name.length);
            diagnostics.push(diagnostic(
                line,
                Math.max(start, tabs + name.length),
                Math.max(start, tabs + name.length) + token.length,
                `'${token}' is not a valid ${expectedType} parameter for '${name}'.`,
                'nav-node-type'
            ));
        }
    });
    return { name };
}

export function analyzeMetaf(text: string): AnalysisResult {
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const diagnostics: MetafDiagnostic[] = [];
    const definitions: MetafSymbol[] = [];
    const references: MetafReference[] = [];
    const states = new Map<string, number>();
    const navs = new Map<string, number>();
    let currentState: string | undefined;
    let stateHasRule = false;
    let awaitingAction = false;
    let actionForLine = -1;
    let inNav = false;
    let inLegacyNavData = false;
    let sawState = false;
    let navSeen = false;
    const conditionContainers: number[] = [];
    const actionContainers: number[] = [];
    let currentNav: { type?: string; tag?: string; line: number; nodeCount: number; flwCount: number; legacy: boolean } | undefined;

    const finalizeNav = (): void => {
        if (!currentNav || currentNav.legacy || !currentNav.type) {
            currentNav = undefined;
            return;
        }
        if (currentNav.type === 'follow' && currentNav.flwCount !== 1) {
            diagnostics.push(diagnostic(
                currentNav.line,
                0,
                lines[currentNav.line]?.length ?? 0,
                `Follow navigation '${currentNav.tag ?? ''}' requires exactly one 'flw' node; found ${currentNav.flwCount}.`,
                'nav-follow-count'
            ));
        }
        currentNav = undefined;
    };

    lines.forEach((rawLine, line) => {
        const split = splitCodeAndComment(rawLine);
        const code = split.code;
        const trimmed = code.trim();
        if (split.unterminatedString !== undefined) {
            diagnostics.push(diagnostic(line, split.unterminatedString, rawLine.length, 'Unterminated metaf string.', 'string-unterminated'));
        }
        if (trimmed.length === 0) {
            return;
        }
        if (hasLeadingSpacesAfterTabs(rawLine)) {
            diagnostics.push(diagnostic(line, leadingTabs(rawLine), leadingTabs(rawLine) + 1, 'Indentation is tab-sensitive; use tabs, not spaces, at the start of a metaf line.', 'indentation-space'));
        }

        const tabs = leadingTabs(code);
        const body = code.slice(tabs).replace(/^ +/, '');
        if (body.startsWith('STATE:')) {
            finalizeNav();
            if (navSeen) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, 'States and rules must appear before all navigation definitions.', 'nav-order'));
            }
            conditionContainers.length = 0;
            actionContainers.length = 0;
            if (awaitingAction) {
                diagnostics.push(diagnostic(actionForLine, 0, lines[actionForLine]?.length ?? 0, 'Condition must be followed by a `DO:` action.', 'missing-action'));
                awaitingAction = false;
            }
            inNav = false;
            navSeen = navSeen || false;
            sawState = true;
            if (tabs !== 0) {
                diagnostics.push(diagnostic(line, 0, tabs, '`STATE:` must begin at the start of the line.', 'state-indent'));
            }
            const match = /^STATE:\s+(\{(?:\{\{|\}\}|[^{}])*\})\s*$/.exec(body);
            if (!match) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, '`STATE:` requires one brace-delimited state name.', 'state-parameters'));
                currentState = undefined;
                return;
            }
            const name = stringValues(match[1])[0] ?? '';
            const start = rawLine.indexOf(name, tabs + 6);
            definitions.push({ kind: 'state', name, range: range(line, start, start + name.length) });
            if (states.has(name)) {
                diagnostics.push(diagnostic(line, start, start + name.length, `State '${name}' is already defined on line ${states.get(name)! + 1}.`, 'state-duplicate'));
            } else {
                states.set(name, line);
            }
            if (currentState && !stateHasRule) {
                diagnostics.push(diagnostic(line, 0, 6, `State '${currentState}' must contain at least one rule.`, 'state-empty'));
            }
            currentState = name;
            stateHasRule = false;
            return;
        }

        if (body.startsWith('NAVDATA:')) {
            finalizeNav();
            if (awaitingAction) {
                diagnostics.push(diagnostic(actionForLine, 0, lines[actionForLine]?.length ?? 0, 'Condition must be followed by a `DO:` action.', 'missing-action'));
                awaitingAction = false;
            }
            navSeen = true;
            inNav = true;
            inLegacyNavData = true;
            currentNav = { line, nodeCount: 0, flwCount: 0, legacy: true };
            diagnostics.push(diagnostic(
                line,
                tabs,
                tabs + 8,
                'Legacy `NAVDATA:` blocks are not current `.af` syntax. Convert the route to `NAV: <tag> <type>` followed by `pnt`/`prt`/other node lines.',
                'legacy-navdata'
            ));
            const legacyMatch = /^NAVDATA:\s+([^\s]+)\s+(\d+)/.exec(body);
            if (legacyMatch) {
                const name = legacyMatch[1];
                const start = rawLine.indexOf(name, tabs + 8);
                definitions.push({ kind: 'nav', name, range: range(line, start, start + name.length) });
                if (!navs.has(name)) {
                    navs.set(name, line);
                }
            }
            return;
        }

        if (body.startsWith('NAV:')) {
            finalizeNav();
            if (awaitingAction) {
                diagnostics.push(diagnostic(actionForLine, 0, lines[actionForLine]?.length ?? 0, 'Condition must be followed by a `DO:` action.', 'missing-action'));
                awaitingAction = false;
            }
            inNav = true;
            inLegacyNavData = false;
            navSeen = true;
            if (tabs !== 0) {
                diagnostics.push(diagnostic(line, 0, tabs, '`NAV:` must begin at the start of the line.', 'nav-indent'));
            }
            const match = /^NAV:\s+([A-Za-z_][A-Za-z0-9_]*)\s+(circular|linear|once|follow)\s*$/.exec(body);
            if (!match) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, '`NAV:` requires a literal tag and one of `circular`, `linear`, `once`, or `follow`.', 'nav-parameters'));
                return;
            }
            const name = match[1];
            currentNav = { type: match[2], tag: name, line, nodeCount: 0, flwCount: 0, legacy: false };
            const start = rawLine.indexOf(name, tabs + 4);
            definitions.push({ kind: 'nav', name, range: range(line, start, start + name.length) });
            if (navs.has(name)) {
                diagnostics.push(diagnostic(line, start, start + name.length, `Navigation tag '${name}' is already defined on line ${navs.get(name)! + 1}.`, 'nav-duplicate'));
            } else {
                navs.set(name, line);
            }
            return;
        }

        if (inNav) {
            if (inLegacyNavData) {
                return;
            }
            if (body.startsWith('IF:') || body.startsWith('DO:') || body.startsWith('STATE:')) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, 'States and rules must appear before all navigation definitions.', 'nav-order'));
                return;
            }
            const node = validateNavigationNode(line, rawLine, body, tabs, diagnostics).name;
            if (node && currentNav) {
                currentNav.nodeCount++;
                if (node === 'flw') {
                    currentNav.flwCount++;
                    if (currentNav.type !== 'follow') {
                        diagnostics.push(diagnostic(line, tabs, tabs + node.length, `Only 'follow' navigation can contain an 'flw' node.`, 'nav-flw-type'));
                    }
                } else if (currentNav.type === 'follow') {
                    diagnostics.push(diagnostic(line, tabs, tabs + node.length, `Follow navigation can only contain an 'flw' node.`, 'nav-follow-node'));
                }
            }
            return;
        }

        if (navSeen && !body.startsWith('NAV:')) {
            diagnostics.push(diagnostic(line, 0, code.trimEnd().length, 'States and rules must appear before navigation definitions.', 'nav-order'));
            return;
        }

        if (body.startsWith('IF:')) {
            actionContainers.length = 0;
            conditionContainers.length = 0;
            if (awaitingAction) {
                diagnostics.push(diagnostic(actionForLine, 0, lines[actionForLine]?.length ?? 0, 'Condition must be followed by a `DO:` action.', 'missing-action'));
            }
            if (!sawState || !currentState) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, '`IF:` must be inside a `STATE:`.', 'rule-no-state'));
            }
            if (tabs !== 1) {
                diagnostics.push(diagnostic(line, 0, Math.max(tabs, 1), '`IF:` must be indented with exactly one tab.', 'if-indent'));
            }
            awaitingAction = true;
            actionForLine = line;
            stateHasRule = true;
            const operationText = body.slice(3).trimStart();
            const operationStart = rawLine.indexOf(operationText, tabs + 3);
            const result = validateOperation(line, rawLine, code, 'condition', operationStart, operationText, diagnostics, references);
            if (result.name === 'All' || result.name === 'Any') {
                conditionContainers.push(2);
            }
            return;
        }

        if (body.startsWith('DO:')) {
            conditionContainers.length = 0;
            if (!awaitingAction) {
                diagnostics.push(diagnostic(line, 0, code.trimEnd().length, '`DO:` requires a preceding `IF:` in the same state.', 'action-orphan'));
            }
            if (tabs !== 2) {
                diagnostics.push(diagnostic(line, 0, Math.max(tabs, 1), '`DO:` must be indented with exactly two tabs.', 'do-indent'));
            }
            awaitingAction = false;
            const operationText = body.slice(3).trimStart();
            const operationStart = rawLine.indexOf(operationText, tabs + 3);
            const result = validateOperation(line, rawLine, code, 'action', operationStart, operationText, diagnostics, references);
            if (result.name === 'DoAll') {
                actionContainers.push(3);
            }
            return;
        }

        const operationMatch = /^(\w+)/.exec(body);
        if (operationMatch) {
            const operation = operations.find(item => item.name === operationMatch[1]);
            if (operation) {
                const containers = operation.kind === 'condition' ? conditionContainers : actionContainers;
                while (containers.length > 0 && tabs <= containers.at(-1)!) {
                    containers.pop();
                }
                if (containers.length === 0) {
                    diagnostics.push(diagnostic(
                        line,
                        0,
                        tabs + operation.name.length,
                        `'${operation.name}' must be nested inside ${operation.kind === 'condition' ? '`All`, `Any`, or a rule condition' : '`DoAll` or a rule action'} on the same line as its label.`,
                        'operation-parent'
                    ));
                }
                if (tabs < 2) {
                    diagnostics.push(diagnostic(line, 0, tabs + operation.name.length, `'${operation.name}' must be nested after a container or rule label.`, 'operation-indent'));
                }
                if (containers.length > 0 && tabs !== containers.at(-1)! + 1) {
                    diagnostics.push(diagnostic(
                        line,
                        0,
                        tabs,
                        `'${operation.name}' must be indented exactly ${containers.at(-1)! + 1} tabs inside its container; found ${tabs}.`,
                        'operation-nesting'
                    ));
                }
                validateOperation(line, rawLine, code, operation.kind, tabs, body, diagnostics, references);
                if (operation.name === 'All' || operation.name === 'Any' || operation.name === 'DoAll') {
                    containers.push(tabs);
                }
                return;
            }
        }

        diagnostics.push(diagnostic(line, tabs, code.trimEnd().length, 'Unrecognized metaf syntax.', 'syntax'));
    });

    finalizeNav();
    if (awaitingAction) {
        const last = lines[actionForLine] ?? '';
        diagnostics.push(diagnostic(actionForLine, 0, last.length, 'Condition must be followed by a `DO:` action.', 'missing-action'));
    }
    if (currentState && !stateHasRule) {
        const definition = definitions.filter(item => item.kind === 'state').at(-1);
        diagnostics.push(diagnostic(definition?.range.start.line ?? lines.length - 1, 0, 6, `State '${currentState}' must contain at least one rule.`, 'state-empty'));
    }

    for (const reference of references) {
        const definitionsForKind = reference.kind === 'state' ? states : navs;
        if (!definitionsForKind.has(reference.name)) {
            diagnostics.push({
                range: reference.range,
                severity: 'error',
                message: `${reference.kind === 'state' ? 'State' : 'Navigation tag'} '${reference.name}' is not defined in this file.`,
                code: `${reference.kind}-undefined`
            });
        }
    }

    return { diagnostics, definitions, references };
}

export function wordAt(text: string, position: Position): { word: string; range: Range } | undefined {
    const lines = text.split(/\r?\n/);
    const line = lines[position.line] ?? '';
    let start = position.character;
    let end = position.character;
    while (start > 0 && /[A-Za-z0-9_-]/.test(line[start - 1])) {
        start--;
    }
    while (end < line.length && /[A-Za-z0-9_-]/.test(line[end])) {
        end++;
    }
    if (start === end) {
        return undefined;
    }
    return { word: line.slice(start, end), range: range(position.line, start, end) };
}
