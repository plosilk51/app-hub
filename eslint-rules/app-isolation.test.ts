import { RuleTester } from 'eslint';
import path from 'node:path';
import rule from './app-isolation.js';

const srcRoot = path.resolve('/repo/src');
const f = (p: string) => path.join(srcRoot, p);
const opts = [{ srcRoot }];

new RuleTester({ languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }).run('app-isolation', rule, {
  valid: [
    { filename: f('apps/a/App.tsx'), code: "import { Button } from '../../core/ui';", options: opts },
    { filename: f('apps/a/screens/Home.tsx'), code: "import x from '../logic/x';", options: opts },
    { filename: f('apps/a/App.tsx'), code: "import React from 'react';", options: opts },
    { filename: f('apps/a/manifest.ts'), code: "const l = () => import('./App');", options: opts },
    { filename: f('hub/registry.ts'), code: "import m from '../apps/a/manifest';", options: opts },
    { filename: f('core/ui/index.ts'), code: "import './Button';", options: opts },
  ],
  invalid: [
    { filename: f('apps/a/App.tsx'), code: "import x from '../b/logic';", options: opts, errors: [{ messageId: 'crossApp' }] },
    { filename: f('apps/a/App.tsx'), code: "export * from '../b/logic';", options: opts, errors: [{ messageId: 'crossApp' }] },
    { filename: f('apps/a/App.tsx'), code: "const m = import('../b/App');", options: opts, errors: [{ messageId: 'crossApp' }] },
    { filename: f('apps/a/App.tsx'), code: "import { apps } from '../../hub/registry';", options: opts, errors: [{ messageId: 'appToNonCore' }] },
    { filename: f('core/ui/x.ts'), code: "import a from '../../apps/a/manifest';", options: opts, errors: [{ messageId: 'coreToApp' }] },
  ],
});
