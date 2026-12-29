// Bug-catching rules only; formatting belongs to Prettier.
export default [
  {
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'script' },
    rules: {
      'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-dupe-else-if': 'error',
      'no-self-assign': 'error', 'use-isnan': 'error', 'valid-typeof': 'error',
      'no-redeclare': 'error', 'no-unused-vars': 'warn',
    },
  },
];
