// Flat config for the whole monorepo. Prettier owns formatting, so
// eslint-config-prettier comes last and switches off any conflicting rule.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist",
      "**/node_modules",
      "**/coverage",
      "**/playwright-report",
      "**/test-results",
      "apps/api/src/generated", // generated Prisma client
    ],
  },

  js.configs.recommended,
  tseslint.configs.recommended,

  // A leading underscore marks a deliberately unused parameter, variable or destructured key.
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          destructuredArrayIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
    },
  },

  // Back end, shared package and E2E suite run on Node.
  {
    files: ["apps/api/**/*.ts", "packages/shared/**/*.ts", "e2e/**/*.ts"],
    languageOptions: { globals: globals.node },
  },

  // Tooling files run on Node too.
  {
    files: ["**/*.config.{js,ts,mjs}", "**/scripts/*.mjs"],
    languageOptions: { globals: globals.node },
  },

  // Front end: browser globals, hooks rules, fast-refresh safety and accessibility.
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    plugins: { "react-refresh": reactRefresh },
    languageOptions: { globals: globals.browser },
    rules: {
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
    },
  },

  // Tests: a non-null assertion after an explicit expectation is idiomatic there.
  {
    files: ["**/*.test.{ts,tsx}", "**/test/**"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },

  prettier,
);
