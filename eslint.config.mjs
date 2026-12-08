import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

export default [
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
    },
    rules: {
      ...tsPlugin.configs['recommended'].rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Financial safety rules
      'no-floating-decimal': 'error',
      // Security rules
      'no-eval': 'error',
      'no-implied-eval': 'error',
      // Ban dangerouslySetInnerHTML usage
    },
  },
  {
    ignores: ['node_modules/**', 'dist/**', '.next/**', 'out/**', '*.js'],
  },
];
