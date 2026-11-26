import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const layer = (files, forbidden) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: forbidden }] },
});

export default tseslint.config(
  { ignores: ['dist', 'dist-concepts', 'node_modules', 'coverage', 'playwright-report', 'test-results', 'concepts'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'max-lines': ['warn', { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ['tests/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', '@typescript-eslint/no-dynamic-delete': 'off' },
  },
  // Layer boundaries (fast feedback in editor; dependency-cruiser enforces the full graph in CI).
  layer(['src/domain/**', 'src/shared/**'], [
    { group: ['react', 'react-dom', 'three', 'three/*', 'gsap', 'gsap/*', '@gsap/*'], message: 'Domain/shared must stay framework-free.' },
  ]),
  layer(['src/application/**'], [
    { group: ['react', 'react-dom', 'three', 'three/*', 'gsap', '@/infrastructure/*', '@/presentation/*', '@/graphics/*'], message: 'Application depends only on domain + shared.' },
  ]),
  layer(['src/graphics/**'], [
    { group: ['react', 'react-dom', '@/domain/*', '@/application/*', '@/infrastructure/*', '@/presentation/*'], message: 'Graphics engine is independent of app logic and UI.' },
  ]),
  layer(['src/presentation/**'], [
    { group: ['three', 'three/*', '@/infrastructure/*'], message: 'UI talks to graphics only via graphics/contract and never to infrastructure.' },
  ]),
);
