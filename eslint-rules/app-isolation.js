// Custom ESLint rule enforcing the hub's module boundaries:
//  - src/apps/<id>/** may import only from src/core/**, its own folder, and npm packages.
//    (No imports from another app, from src/hub, or from anything else in src.)
//  - src/core/** may not import from src/apps/** or src/hub/**.
import path from 'node:path';

function classify(absFile, srcRoot) {
  const rel = path.relative(srcRoot, absFile).split(path.sep);
  if (rel[0] === '..') return { area: 'outside' };
  if (rel[0] === 'apps' && rel.length > 2) return { area: 'app', app: rel[1] };
  if (rel[0] === 'core') return { area: 'core' };
  if (rel[0] === 'hub') return { area: 'hub' };
  return { area: 'other' };
}

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  meta: {
    type: 'problem',
    docs: { description: 'Apps may import only from src/core and their own folder; core may not import apps or hub.' },
    schema: [{ type: 'object', properties: { srcRoot: { type: 'string' } }, additionalProperties: false }],
    messages: {
      crossApp: 'App "{{from}}" must not import from app "{{to}}". Move shared code to src/core/ (backward compatible).',
      appToNonCore: 'Apps may import only from src/core/ and their own folder (found "{{source}}").',
      coreToApp: 'src/core must not depend on apps or the hub (found "{{source}}").',
    },
  },
  create(context) {
    const srcRoot = path.resolve(context.options[0]?.srcRoot ?? path.join(context.cwd, 'src'));
    const file = path.resolve(context.filename);
    const from = classify(file, srcRoot);
    if (from.area !== 'app' && from.area !== 'core') return {};

    function check(node, source) {
      if (typeof source !== 'string' || !source.startsWith('.')) return; // npm package or alias
      const target = classify(path.resolve(path.dirname(file), source), srcRoot);
      if (from.area === 'app') {
        if (target.area === 'core') return;
        if (target.area === 'app' && target.app === from.app) return;
        if (target.area === 'app') {
          context.report({ node, messageId: 'crossApp', data: { from: from.app, to: target.app } });
        } else {
          context.report({ node, messageId: 'appToNonCore', data: { source } });
        }
      } else if (from.area === 'core' && (target.area === 'app' || target.area === 'hub')) {
        context.report({ node, messageId: 'coreToApp', data: { source } });
      }
    }

    return {
      ImportDeclaration: (n) => check(n, n.source.value),
      ExportNamedDeclaration: (n) => n.source && check(n, n.source.value),
      ExportAllDeclaration: (n) => check(n, n.source.value),
      ImportExpression: (n) => n.source.type === 'Literal' && check(n, n.source.value),
    };
  },
};

export default rule;
