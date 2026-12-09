module.exports = {
	extends: "@wordpress/stylelint-config/scss",
	plugins: [
		"stylelint-no-unsupported-browser-features"
	],
	overrides: [
		{
			files: ["**/*.scss"],
			customSyntax: "postcss-scss"
		}
	],
	rules: {
		"plugin/no-unsupported-browser-features": [
			true,
			{
				severity: "error",
				ignore: [
					"user-select-none", // Not supported in UC browser for Android - not that important if this doesn't work.
					"css3-cursors",
					"css3-cursors-newer",
					"css-masks",
				],
				ignorePartialSupport: true,
			}
		],
		"at-rule-empty-line-before": null,
		"at-rule-no-unknown": null,
		"comment-empty-line-before": null,
		"declaration-block-no-duplicate-properties": null,
		"declaration-property-unit-whitelist": null,
		"font-weight-notation": null,
		"max-line-length": null,
		"no-descending-specificity": null,
		"no-duplicate-selectors": null,
		"rule-empty-line-before": null,
		"selector-class-pattern": null,
		"value-keyword-case": null,
		"length-zero-no-unit": null,
		"font-family-no-missing-generic-family-keyword": null,
		"property-no-unknown": [
			true,
			{
				ignoreProperties: [
					"container-type",
					"container-name",
				],
			},
		],
		// Don't use universal sibling selectors like `* + *` or `* ~ *`. When any
		// element is added or removed (inserting a block, undo), they make the
		// browser re-check the styles of almost the whole page, which is slow on
		// big pages. Use `> :where(:not(:first-child))` instead of `> * + *`.
		"selector-disallowed-list": [
			[ /\*\s*[+~]\s*\*/ ],
			{
				message: "Universal sibling selectors (`* + *`, `* ~ *`) make the browser restyle most of the page whenever an element is added. Use `> :where(:not(:first-child))` instead of `> * + *`. (selector-disallowed-list)",
			},
		],
		"scss/at-rule-no-unknown": [
			true,
			{
				ignoreAtRules: [
					"container",
				],
			},
		],
	}
}
