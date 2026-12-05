'use strict'

const defaultPreset = require('./presets/default')

/**
 * Environment variables that make a job run a different variant of the same
 * suite (engine type, provider, preview features, ...). They are not part of
 * the Jest config, so they go into the cache key: a record made by one variant
 * must not be used to skip tests in another.
 */
const variantEnvVars = [
  'PRISMA_CLIENT_ENGINE_TYPE',
  'PRISMA_CLI_QUERY_ENGINE_TYPE',
  'TEST_ENGINE_TYPE',
  'TEST_PREVIEW_FEATURES',
  'TEST_CLIENT_RUNTIME',
  'TEST_DATA_PROXY',
  'ONLY_TEST_PROVIDERS',
  'ONLY_TEST_PROVIDER_ADAPTERS',
]

/**
 * When one of these is set, the engines come from outside the repository (a
 * custom engine build), so no change in the checkout tells whether a test is
 * affected. Every test runs.
 */
const customEngineEnvVars = ['PRISMA_QUERY_ENGINE_LIBRARY', 'PRISMA_QUERY_ENGINE_BINARY', 'PRISMA_SCHEMA_ENGINE_BINARY']

/**
 * Files the tests depend on without reading them: the databases the tests
 * connect to are defined in `docker/`, and their URLs in `.db.env`.
 */
const dependencies = {
  'packages/**': ['docker/**', '.db.env'],
}

/** `@useblacksmith/jest` requires Node.js 22.15 or newer. */
function isNodeSupported() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  return major > 22 || (major === 22 && minor >= 15)
}

/**
 * Wraps a Jest config with Blacksmith selective execution: on a Blacksmith
 * runner, Jest skips the test files a change cannot affect. Anywhere else,
 * every test runs.
 * See https://docs.blacksmith.sh/blacksmith-selective-execution/jest
 *
 * The config is returned as is on Node.js versions the plugin does not
 * support, and when custom engines are used.
 *
 * @param config a Jest config, or a function returning one
 */
function withBlacksmith(config) {
  if (!isNodeSupported() || customEngineEnvVars.some((name) => process.env[name])) {
    return config
  }

  const blacksmith = require('@useblacksmith/jest')

  // The plugin adds its reporter to `reporters`, and a config's `reporters`
  // replace the ones of its preset: keep the preset's.
  if (typeof config === 'object' && config.preset !== undefined && config.reporters === undefined) {
    config = { ...config, reporters: defaultPreset.reporters }
  }

  return blacksmith.withBlacksmith(config, {
    dependencies,
    cacheKey: variantEnvVars.map((name) => `${name}=${process.env[name] ?? ''}`).join(','),
  })
}

module.exports = { withBlacksmith }
