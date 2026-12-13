// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/**'],
  },
  {
    rules: {
      // setState in effects is a valid pattern for loading state and socket sync
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
