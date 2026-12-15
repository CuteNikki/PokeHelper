// @ts-check

import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // The dashboard is its own package, checked with its own config
  globalIgnores(['dashboard/**']),
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Only current APIs, also where an overload or a parameter is what's deprecated
      '@typescript-eslint/no-deprecated': 'error',
    },
  },
);
