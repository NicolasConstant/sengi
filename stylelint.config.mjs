/** @type {import('stylelint').Config} */
export default {
    extends: ['stylelint-config-standard-scss'],
    rules: {
        'selector-pseudo-element-no-unknown': [
            true,
            {
                ignorePseudoElements: ['ng-deep'],
            },
        ],
        'property-no-unknown': [
            true,
            {
                ignoreProperties: ['scrollbar-3dlight-color'],
            },
        ],
        'selector-class-pattern': null,
        'keyframes-name-pattern': null,
        'custom-property-pattern': null,
        'scss/dollar-variable-pattern': null,
        'scss/at-mixin-pattern': null,
        'no-empty-source': null,
        'number-max-precision': 5,
    },
};
