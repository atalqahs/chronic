/** Enforces the layer graph documented in planning/SYSTEM_ARCHITECTURE.md §1. */
const forbid = (name, from, to, comment) => ({ name, severity: 'error', comment, from: { path: from }, to: { path: to } });

module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    { name: 'no-orphans', severity: 'warn', from: { orphan: true, pathNot: '\\.d\\.ts$' }, to: {} },
    forbid('shared-is-leaf', '^src/shared', '^src/(?!shared)', 'shared imports nothing else'),
    forbid('domain-is-pure', '^src/domain', '^src/(?!domain|shared)|node_modules', 'domain depends only on shared'),
    forbid('application-inward', '^src/application', '^src/(?!application|domain|shared)|node_modules', 'application depends only on domain/shared'),
    forbid('infra-no-ui', '^src/infrastructure', '^src/(presentation|graphics|motion|design-system|app)/', 'infrastructure implements ports only'),
    forbid('graphics-independent', '^src/graphics', '^src/(domain|application|infrastructure|presentation|localization|app)/', 'graphics receives SceneModel only'),
    forbid('design-system-leaf', '^src/design-system', '^src/(?!design-system|shared)', 'tokens are a leaf'),
    forbid('motion-leaf', '^src/motion', '^src/(?!motion|shared|design-system)', 'motion is a leaf'),
    forbid('localization-leaf', '^src/localization', '^src/(?!localization|shared|domain)', 'messages only'),
    forbid('ui-no-infra', '^src/presentation', '^src/(infrastructure|app)/', 'UI never touches storage directly'),
    forbid('ui-graphics-contract-only', '^src/presentation', '^src/graphics/(?!contract)', 'UI uses graphics/contract only'),
    forbid('ui-no-three', '^src/presentation', 'node_modules/three', 'UI never imports three'),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.app.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'require', 'node', 'default'] },
  },
};
