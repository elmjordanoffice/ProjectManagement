/**
 * How the app is bundled, on top of Expo's own settings (https://docs.expo.dev/guides/customizing-metro and
 * https://docs.expo.dev/guides/minify).
 */
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const { minifierConfig } = config.transformer;

// Arabic stays as it is written. As \u0627 every letter took six bytes in the place of two.
config.transformer.minifierConfig = { ...minifierConfig, output: { ...minifierConfig.output, ascii_only: false } };

// zod brings its own sentences in some fifty languages. The app says what is wrong in its own words and shows none of them.
const { resolveRequest } = config.resolver;
config.resolver.resolveRequest = (context, name, platform) =>
  name === '../locales/index.js' && /[\\/]zod[\\/]v4[\\/]/.test(context.originModulePath) ? { type: 'empty' } : (resolveRequest ?? context.resolveRequest)(context, name, platform);

module.exports = config;
