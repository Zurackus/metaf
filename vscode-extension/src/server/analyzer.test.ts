import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyzeMetaf } from './analyzer';

test('accepts a canonical state, nested rule, and nav', () => {
    const source = [
        'STATE: {Default}',
        '\tIF: Any',
        '\t\t\tAlways',
        '\t\tDO: DoAll',
        '\t\t\t\tSetState {Next}',
        'STATE: {Next}',
        '\tIF: Never',
        '\t\tDO: EmbedNav route {[none]}',
        'NAV: route linear',
        '\tpnt 1.0 2.0 3.0'
    ].join('\n');

    const result = analyzeMetaf(source);
    assert.deepEqual(result.diagnostics.map(item => item.code), []);
    assert.equal(result.definitions.length, 3);
    assert.equal(result.references.length, 2);
});

test('reports malformed indentation, parameters, and unresolved references', () => {
    const result = analyzeMetaf([
        'STATE: {Default}',
        ' IF: Always',
        '\t\tDO: SetState {Missing}',
        'STATE: {Default}'
    ].join('\n'));

    const codes = result.diagnostics.map(item => item.code);
    assert.ok(codes.includes('indentation-space'));
    assert.ok(codes.includes('if-indent'));
    assert.ok(codes.includes('state-duplicate'));
    assert.ok(codes.includes('state-undefined'));
});

test('reports operations nested too deeply inside a container', () => {
    const result = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Any',
        '\t\t\t\tAlways',
        '\t\tDO: None'
    ].join('\n'));

    assert.ok(result.diagnostics.some(item => item.code === 'operation-nesting'));
});

test('reports useful legacy diagnostics for the supplied sample', () => {
    const source = readFileSync('../Razeth.af', 'utf8');
    const result = analyzeMetaf(source);
    const codes = result.diagnostics.map(item => item.code);

    assert.ok(codes.includes('legacy-navdata'));
    assert.ok(codes.includes('operation-parameters'));
    assert.ok(codes.includes('parameter-type'));
    assert.ok(codes.includes('nav-tag-literal'));
    assert.ok(result.definitions.some(item => item.kind === 'state' && item.name === 'Default'));
    assert.ok(!codes.includes('nav-node'));
});

test('validates navigation node argument signatures', () => {
    const valid = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: None',
        'NAV: route linear',
        '\tpnt 1.0 2.0 3.0',
        '\tprt -1.0 .5 2 00ABCDEF'
    ].join('\n'));
    assert.deepEqual(valid.diagnostics.map(item => item.code), []);

    const invalid = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: None',
        'NAV: route linear',
        '\tpnt 1.0 2.0'
    ].join('\n'));
    const codes = invalid.diagnostics.map(item => item.code);
    assert.ok(codes.includes('nav-node-parameters'));
});

test('validates follow nav compatibility and cardinality', () => {
    const forbidden = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: None',
        'NAV: route linear',
        '\tflw 00ABCDEF {Target}'
    ].join('\n'));
    assert.ok(forbidden.diagnostics.some(item => item.code === 'nav-flw-type'));

    const missing = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: None',
        'NAV: route follow'
    ].join('\n'));
    assert.ok(missing.diagnostics.some(item => item.code === 'nav-follow-count'));
});

test('validates seven-double EmbedNav transforms', () => {
    const invalid = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: EmbedNav route {[none]} {1 0 0 1 0 0}',
        'NAV: route linear'
    ].join('\n'));
    assert.ok(invalid.diagnostics.some(item => item.code === 'nav-transform'));

    const valid = analyzeMetaf([
        'STATE: {Default}',
        '\tIF: Always',
        '\t\tDO: EmbedNav route {[none]} {1 0 0 1 2.5 3 4}',
        'NAV: route linear'
    ].join('\n'));
    assert.ok(!valid.diagnostics.some(item => item.code === 'nav-transform'));
});

test('brace strings include expression highlighting scopes', () => {
    const grammar = JSON.parse(readFileSync('syntaxes/metaf.tmLanguage.json', 'utf8')) as {
        repository: {
            string: {
                patterns: Array<{ include?: string }>;
            };
        };
    };
    const includes = grammar.repository.string.patterns.map(pattern => pattern.include);
    assert.ok(includes.includes('#expressionFunction'));
    assert.ok(includes.includes('#number'));
    assert.ok(includes.includes('#operator'));
});
