import test from 'node:test';
import assert from 'node:assert/strict';
import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

interface LspMessage {
    id?: number;
    method?: string;
    result?: unknown;
    params?: {
        uri?: string;
        diagnostics?: unknown[];
    };
}

class LspClient {
    private readonly process: ChildProcessWithoutNullStreams;
    private readonly pending = new Map<number, { resolve: (value: LspMessage) => void; reject: (error: Error) => void }>();
    private readonly notifications: LspMessage[] = [];
    private buffer = Buffer.alloc(0);
    private nextId = 1;

    constructor() {
        this.process = spawn(process.execPath, [join(__dirname, 'server.js'), '--stdio'], {
            cwd: join(__dirname, '..', '..'),
            stdio: ['pipe', 'pipe', 'pipe']
        });
        this.process.stdout.on('data', data => this.receive(data));
        this.process.stderr.on('data', data => {
            process.stderr.write(`[metaf-server] ${data}`);
        });
    }

    private receive(data: Buffer): void {
        this.buffer = Buffer.concat([this.buffer, data]);
        while (true) {
            const headerEnd = this.buffer.indexOf('\r\n\r\n');
            if (headerEnd < 0) {
                return;
            }
            const headers = this.buffer.subarray(0, headerEnd).toString('ascii');
            const match = /Content-Length: (\d+)/i.exec(headers);
            if (!match) {
                throw new Error(`Invalid LSP headers: ${headers}`);
            }
            const length = Number(match[1]);
            const messageEnd = headerEnd + 4 + length;
            if (this.buffer.length < messageEnd) {
                return;
            }
            const message = JSON.parse(this.buffer.subarray(headerEnd + 4, messageEnd).toString('utf8')) as LspMessage;
            this.buffer = this.buffer.subarray(messageEnd);
            if (message.id !== undefined) {
                const pending = this.pending.get(message.id);
                if (pending) {
                    this.pending.delete(message.id);
                    pending.resolve(message);
                }
            } else {
                this.notifications.push(message);
            }
        }
    }

    private send(message: object): void {
        const body = Buffer.from(JSON.stringify(message), 'utf8');
        this.process.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
        this.process.stdin.write(body);
    }

    notify(method: string, params: object): void {
        this.send({ jsonrpc: '2.0', method, params });
    }

    request(method: string, params: object): Promise<LspMessage> {
        const id = this.nextId++;
        const result = new Promise<LspMessage>((resolve, reject) => {
            const timeout = setTimeout(() => {
                this.pending.delete(id);
                reject(new Error(`LSP request timed out: ${method}`));
            }, 5000);
            this.pending.set(id, {
                resolve: message => {
                    clearTimeout(timeout);
                    resolve(message);
                },
                reject: error => {
                    clearTimeout(timeout);
                    reject(error);
                }
            });
        });
        this.send({ jsonrpc: '2.0', id, method, params });
        return result;
    }

    async waitForNotification(method: string): Promise<LspMessage> {
        const timeoutAt = Date.now() + 5000;
        while (Date.now() < timeoutAt) {
            const index = this.notifications.findIndex(message => message.method === method);
            if (index >= 0) {
                return this.notifications.splice(index, 1)[0];
            }
            await new Promise(resolve => setTimeout(resolve, 25));
        }
        throw new Error(`LSP notification timed out: ${method}`);
    }

    async stop(): Promise<void> {
        await this.request('shutdown', {});
        this.notify('exit', {});
        if (this.process.exitCode === null) {
            await new Promise<void>(resolve => {
                this.process.once('close', () => resolve());
                setTimeout(() => {
                    if (this.process.exitCode === null) {
                        this.process.kill();
                    }
                    resolve();
                }, 1000);
            });
        }
    }
}

test('language server publishes diagnostics for the supplied sample', async () => {
    const client = new LspClient();
    try {
        const initialized = await client.request('initialize', {
            processId: null,
            rootUri: null,
            capabilities: {}
        });
        assert.ok(initialized.result);
        client.notify('initialized', {});

        const uri = 'file:///Razeth.af';
        const source = readFileSync('../Razeth.af', 'utf8');
        client.notify('textDocument/didOpen', {
            textDocument: {
                uri,
                languageId: 'metaf',
                version: 1,
                text: source
            }
        });

        test('supports ranged symbols and contextual nested completion', async () => {
            const client = new LspClient();
            try {
                await client.request('initialize', {
                    processId: null,
                    rootUri: null,
                    capabilities: {}
                });
                client.notify('initialized', {});

                const uri = 'file:///symbols.af';
                const source = [
                    'STATE: {Hunting Town}',
                    '\tIF: Always',
                    '\t\tDO: None',
                    'STATE: {Start}',
                    '\tIF: Any',
                    '\t\t\tAl',
                    '\t\tDO: DoAll',
                    '\t\t\t\tSetState {Hunting Town}',
                    '\t\t\t\tSe'
                ].join('\n');
                client.notify('textDocument/didOpen', {
                    textDocument: {
                        uri,
                        languageId: 'metaf',
                        version: 1,
                        text: source
                    }
                });
                await client.waitForNotification('textDocument/publishDiagnostics');

                const definition = await client.request('textDocument/definition', {
                    textDocument: { uri },
                    position: { line: 7, character: 18 }
                });
                const locations = definition.result as Array<{ range: { start: { line: number } } }>;
                assert.equal(locations.length, 1);
                assert.equal(locations[0].range.start.line, 0);

                const references = await client.request('textDocument/references', {
                    textDocument: { uri },
                    position: { line: 0, character: 12 },
                    context: { includeDeclaration: true }
                });
                const referenceLocations = references.result as unknown[];
                assert.equal(referenceLocations.length, 2);

                const conditionCompletion = await client.request('textDocument/completion', {
                    textDocument: { uri },
                    position: { line: 5, character: 5 }
                });
                const conditionItems = conditionCompletion.result as Array<{ label: string }>;
                assert.ok(conditionItems.some(item => item.label === 'Always'));
                assert.ok(!conditionItems.some(item => item.label === 'Chat'));

                const actionCompletion = await client.request('textDocument/completion', {
                    textDocument: { uri },
                    position: { line: 8, character: 6 }
                });
                const actionItems = actionCompletion.result as Array<{ label: string }>;
                assert.ok(actionItems.some(item => item.label === 'Chat'));
                assert.ok(!actionItems.some(item => item.label === 'Always'));
            } finally {
                await client.stop();
            }
        });

        const published = await client.waitForNotification('textDocument/publishDiagnostics');
        assert.equal(published.params?.uri, uri);
        assert.ok((published.params?.diagnostics?.length ?? 0) > 0);

        const hover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position: { line: 1, character: 7 }
        });
        assert.ok(hover.result);
    } finally {
        await client.stop();
    }
});
