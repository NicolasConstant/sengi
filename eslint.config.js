// @ts-check
const eslint = require('@eslint/js');
const { defineConfig } = require('eslint/config');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');
const eslintConfigPrettier = require('eslint-config-prettier/flat');

module.exports = defineConfig([
    {
        files: ['**/*.ts'],
        ignores: ['**/emoji-one.ts'],
        extends: [eslint.configs.recommended, tseslint.configs.recommended, angular.configs.tsRecommended],
        processor: angular.processInlineTemplates,
        rules: {
            '@angular-eslint/directive-selector': [
                'error',
                {
                    type: 'attribute',
                    prefix: 'app',
                    style: 'camelCase',
                },
            ],
            '@angular-eslint/component-selector': [
                'error',
                {
                    type: 'element',
                    prefix: 'app',
                    style: 'kebab-case',
                },
            ],
            '@angular-eslint/prefer-inject': 'warn',
            '@angular-eslint/no-empty-lifecycle-method': 'warn',
            '@angular-eslint/no-input-rename': 'warn',
            '@angular-eslint/no-output-rename': 'warn',
            '@angular-eslint/no-output-native': 'warn',
            '@angular-eslint/no-output-on-prefix': 'warn',
            '@typescript-eslint/no-explicit-any': 'warn',
            '@typescript-eslint/no-unused-vars': [
                'warn',
                {
                    caughtErrors: 'none',
                },
            ],
            'no-useless-escape': 'warn',
            'no-empty': ['error', { allowEmptyCatch: true }],
        },
    },
    {
        files: ['**/*.html'],
        extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
        rules: {
            '@angular-eslint/template/alt-text': 'warn',
            '@angular-eslint/template/click-events-have-key-events': 'warn',
            '@angular-eslint/template/interactive-supports-focus': 'warn',
            '@angular-eslint/template/label-has-associated-control': 'warn',
        },
    },
    eslintConfigPrettier,
]);
