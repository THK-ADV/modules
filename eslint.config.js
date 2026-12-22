import { includeIgnoreFile } from '@eslint/compat'
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import svelte from 'eslint-plugin-svelte'
import globals from 'globals'
import { fileURLToPath } from 'node:url'
import ts from 'typescript-eslint'
import { loadConfig } from '@sveltejs/load-config'

const svelteConfig = (await loadConfig('./', { traverse: false }))?.config

const gitignorePath = fileURLToPath(new URL('./.gitignore', import.meta.url))

export default ts.config(
  includeIgnoreFile(gitignorePath),
  {
    ignores: ['.agents/**']
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  ...svelte.configs.recommended,
  prettier,
  ...svelte.configs.prettier,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node }
    },
    rules: {
      'no-undef': 'off',
      'svelte/no-navigation-without-resolve': 'off' // this rule is intentionally disabled, because the current implementation does not support query parameters or fragments (see https://github.com/sveltejs/kit/issues/14103)
    }
  },
  {
    // Without `projectService`, since type information makes linting 15 times slower and only serves svelte/no-unused-props
    files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
    languageOptions: {
      parserOptions: {
        extraFileExtensions: ['.svelte'],
        parser: ts.parser,
        svelteConfig
      }
    }
  }
)
