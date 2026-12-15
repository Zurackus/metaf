import {
    CompletionItem,
    CompletionItemKind,
    createConnection,
    Diagnostic,
    DiagnosticSeverity,
    DidChangeConfigurationNotification,
    DocumentSymbol,
    Hover,
    InitializeParams,
    InitializeResult,
    Location,
    MarkupKind,
    ProposedFeatures,
    ReferenceParams,
    SymbolKind,
    TextDocumentPositionParams,
    TextDocuments
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import {
    analyzeMetaf,
    AnalysisResult,
    MetafDiagnostic,
    navigationTypes,
    operations,
    OperationKind,
    wordAt
} from './analyzer';

const connection = createConnection(ProposedFeatures.all);
const documents = new TextDocuments(TextDocument);
let hasConfigurationCapability = false;

function toDiagnostic(diagnostic: MetafDiagnostic): Diagnostic {
    return {
        range: diagnostic.range,
        severity: diagnostic.severity === 'warning' ? DiagnosticSeverity.Warning : DiagnosticSeverity.Error,
        source: 'metaf',
        code: diagnostic.code,
        message: diagnostic.message
    };
}

function validate(document: TextDocument): void {
    const result = analyzeMetaf(document.getText());
    void connection.sendDiagnostics({
        uri: document.uri,
        diagnostics: result.diagnostics.map(toDiagnostic)
    });
}

function operationHover(name: string): Hover | undefined {
    const operation = operations.find(item => item.name === name);
    if (!operation) {
        return undefined;
    }
    const signature = operation.signature ? ` ${operation.signature}` : '';
    return {
        contents: {
            kind: MarkupKind.Markdown,
            value: `\`${operation.name}${signature}\`\n\n${operation.description}\n\n**${operation.kind} operation**`
        }
    };
}

function completionItems(kind: OperationKind | undefined, replaceStart?: number): CompletionItem[] {
    const matching = kind === undefined ? operations : operations.filter(item => item.kind === kind);
    return matching.map(operation => ({
        label: operation.name,
        kind: operation.kind === 'condition' ? CompletionItemKind.Keyword : CompletionItemKind.Function,
        detail: `${operation.kind}: ${operation.name}${operation.signature ? ` ${operation.signature}` : ''}`,
        documentation: {
            kind: MarkupKind.Markdown,
            value: operation.description
        },
        insertText: operation.name,
        data: operation.name,
        textEdit: replaceStart === undefined ? undefined : {
            range: {
                start: { line: 0, character: replaceStart },
                end: { line: 0, character: replaceStart }
            },
            newText: operation.name
        }
    }));
}

function nestedCompletionKind(text: string, position: TextDocumentPositionParams['position']): OperationKind | undefined {
    const lines = text.split(/\r?\n/);
    const currentLine = lines[position.line] ?? '';
    const currentTabs = currentLine.match(/^\t*/)?.[0].length ?? 0;
    if (currentTabs < 3) {
        return undefined;
    }
    for (let line = position.line - 1; line >= 0; line--) {
        const candidate = lines[line];
        const body = candidate.trimStart();
        if (!body) {
            continue;
        }
        const tabs = candidate.match(/^\t*/)?.[0].length ?? 0;
        if (tabs === 1 && currentTabs === 3) {
            if (/^IF:\s+(?:All|Any)\b/.test(body)) {
                return 'condition';
            }
        }
        if (tabs === 2 && currentTabs === 4) {
            if (/^DO:\s+DoAll\b/.test(body)) {
                return 'action';
            }
        }
        if (tabs === currentTabs - 1) {
            if (/^(?:All|Any)\b/.test(body)) {
                return 'condition';
            }
            if (/^DoAll\b/.test(body)) {
                return 'action';
            }
            return undefined;
        }
        if (tabs < currentTabs - 1) {
            return undefined;
        }
    }
    return undefined;
}

connection.onInitialize((params: InitializeParams): InitializeResult => {
    hasConfigurationCapability = Boolean(params.capabilities.workspace?.configuration);
    return {
        capabilities: {
            textDocumentSync: 1,
            completionProvider: {
                resolveProvider: true,
                triggerCharacters: ['\t', ' ', ':']
            },
            hoverProvider: true,
            definitionProvider: true,
            referencesProvider: true,
            documentSymbolProvider: true
        }
    };
});

connection.onInitialized(() => {
    if (hasConfigurationCapability) {
        void connection.client.register(DidChangeConfigurationNotification.type, undefined);
    }
});

documents.onDidOpen(event => validate(event.document));
documents.onDidChangeContent(event => validate(event.document));
documents.onDidClose(event => {
    void connection.sendDiagnostics({ uri: event.document.uri, diagnostics: [] });
});

connection.onCompletion((params: TextDocumentPositionParams): CompletionItem[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
        return [];
    }
    const line = document.getText().split(/\r?\n/)[params.position.line] ?? '';
    const beforeCursor = line.slice(0, params.position.character);
    if (/^\s*IF:\s*[A-Za-z_]*$/.test(beforeCursor)) {
        return completionItems('condition');
    }
    if (/^\s*DO:\s*[A-Za-z_]*$/.test(beforeCursor)) {
        return completionItems('action');
    }
    if (/^\s*NAV:\s+[A-Za-z_][A-Za-z0-9_]*\s+[a-z]*$/.test(beforeCursor)) {
        return navigationTypes.map(type => ({
            label: type,
            kind: CompletionItemKind.EnumMember,
            detail: 'metaf navigation type'
        }));
    }
    if (/^\s*STATE:\s*$/.test(beforeCursor)) {
        return [{
            label: '{Default}',
            kind: CompletionItemKind.Snippet,
            detail: 'State definition',
            insertText: '{$1name}',
            insertTextFormat: 2
        }];
    }
    if (/^\t{2,}[A-Za-z_]*$/.test(beforeCursor)) {
        return completionItems(nestedCompletionKind(document.getText(), params.position));
    }
    return [];
});

connection.onCompletionResolve(item => item);

connection.onHover((params: TextDocumentPositionParams): Hover | null => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
        return null;
    }
    const target = wordAt(document.getText(), params.position);
    if (!target) {
        return null;
    }
    const operation = operationHover(target.word);
    if (operation) {
        return operation;
    }
    if (target.word === 'IF') {
        return { contents: { kind: MarkupKind.Markdown, value: '`IF:` begins a rule condition and must be indented with one tab.' } };
    }
    if (target.word === 'DO') {
        return { contents: { kind: MarkupKind.Markdown, value: '`DO:` begins a rule action and must be indented with two tabs.' } };
    }
    if (target.word === 'STATE') {
        return { contents: { kind: MarkupKind.Markdown, value: '`STATE: {name}` defines a uniquely named state.' } };
    }
    if (target.word === 'NAV' || target.word === 'NAVDATA') {
        return {
            contents: {
                kind: MarkupKind.Markdown,
                value: target.word === 'NAV'
                    ? '`NAV: tag type` begins a current-format navigation definition.'
                    : '`NAVDATA:` is legacy syntax; migrate it to `NAV:` plus one-tab-indented nav node lines.'
            }
        };
    }
    return null;
});

function containsPosition(target: { start: { line: number; character: number }; end: { line: number; character: number } }, position: { line: number; character: number }): boolean {
    return (position.line > target.start.line ||
        (position.line === target.start.line && position.character >= target.start.character)) &&
        (position.line < target.end.line ||
            (position.line === target.end.line && position.character <= target.end.character));
}

function symbolAtPosition(analysis: AnalysisResult, position: { line: number; character: number }): AnalysisResult['definitions'][number] | AnalysisResult['references'][number] | undefined {
    return [...analysis.definitions, ...analysis.references]
        .find(item => containsPosition(item.range, position));
}

connection.onDefinition((params: TextDocumentPositionParams): Location[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
        return [];
    }
    const analysis = analyzeMetaf(document.getText());
    const occurrence = symbolAtPosition(analysis, params.position);
    if (!occurrence) {
        return [];
    }
    return analysis.definitions
        .filter(item => item.kind === occurrence.kind && item.name === occurrence.name)
        .map(item => ({ uri: document.uri, range: item.range }));
});

connection.onReferences((params: ReferenceParams): Location[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
        return [];
    }
    const analysis = analyzeMetaf(document.getText());
    const occurrence = symbolAtPosition(analysis, params.position);
    if (!occurrence) {
        return [];
    }
    const locations = analysis.references
        .filter(item => item.kind === occurrence.kind && item.name === occurrence.name)
        .map(item => ({ uri: document.uri, range: item.range }));
    if (params.context.includeDeclaration) {
        locations.push(...analysis.definitions
            .filter(item => item.kind === occurrence.kind && item.name === occurrence.name)
            .map(item => ({ uri: document.uri, range: item.range })));
    }
    return locations;
});

connection.onDocumentSymbol((params): DocumentSymbol[] => {
    const document = documents.get(params.textDocument.uri);
    if (!document) {
        return [];
    }
    return analyzeMetaf(document.getText()).definitions.map(item => ({
        name: item.name,
        kind: item.kind === 'state' ? SymbolKind.Class : SymbolKind.Module,
        range: item.range,
        selectionRange: item.range
    }));
});

documents.listen(connection);
connection.listen();
