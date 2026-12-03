// @ts-check
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import stylistic from '@stylistic/eslint-plugin';
import sharedRules from '../../eslint.shared.mjs';

export default defineConfig(
  { ignores: [ 'dist/**', 'src/prisma/contract.d.ts' ] },
  ...tseslint.configs.recommended,
  { plugins: { '@stylistic': stylistic } },
  ...sharedRules
);
