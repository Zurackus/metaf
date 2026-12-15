import * as path from 'node:path';
import { ExtensionContext, workspace } from 'vscode';
import {
    LanguageClient,
    LanguageClientOptions,
    ServerOptions,
    TransportKind
} from 'vscode-languageclient/node';

let client: LanguageClient | undefined;

export function activate(context: ExtensionContext): void {
    const serverModule = context.asAbsolutePath(path.join('dist', 'server.js'));
    const serverOptions: ServerOptions = {
        run: { module: serverModule, transport: TransportKind.stdio },
        debug: {
            module: serverModule,
            transport: TransportKind.stdio,
            options: { execArgv: ['--nolazy', '--inspect=6009'] }
        }
    };
    const clientOptions: LanguageClientOptions = {
        documentSelector: [{ scheme: 'file', language: 'metaf' }],
        synchronize: {
            configurationSection: 'metaf'
        },
        outputChannelName: 'metaf Language Server'
    };
    client = new LanguageClient(
        'metafLanguageServer',
        'metaf Language Server',
        serverOptions,
        clientOptions
    );
    context.subscriptions.push(client);
    void client.start();
}

export function deactivate(): Thenable<void> | undefined {
    return client?.stop();
}
