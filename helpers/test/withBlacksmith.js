'use strict'

const fs = require('fs')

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
  'TEST_SKIP_MONGODB',
  'TEST_SKIP_MSSQL',
  'TEST_SKIP_COCKROACHDB',
  'TEST_SKIP_POSTGRESQL',
  'TEST_SKIP_SQLITE',
  'TEST_SKIP_VITESS',
  'TEST_SKIP_PG',
  'TEST_SKIP_NEON',
  'TEST_SKIP_PLANETSCALE',
  'TEST_SKIP_LIBSQL',
  'TEST_SKIP_D1',
  'RELATION_MODE',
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
 * Whether the run is on a Blacksmith runner, told the way the plugin finds
 * the runner's record service: the VM token, from the environment or from the
 * kernel command line. Off a runner the plugin would still select tests from
 * the record it keeps in `node_modules/.cache`, so it is not loaded there.
 */
function isBlacksmithRunner() {
  if (process.env.BLACKSMITH_VM_TOKEN) {
    return true
  }
  if (process.platform !== 'linux') {
    return false
  }
  try {
    return /(^|\s)vm_token=\S/.test(fs.readFileSync('/proc/cmdline', 'utf8'))
  } catch {
    return false
  }
}

/**
 * The options a config leaves to its preset and the plugin has to see. Jest
 * applies the preset after the plugin has read the config, and a config's
 * `reporters` replace its preset's once the plugin adds its own.
 */
function withPresetOptions(config) {
  if (config.preset === undefined) {
    return config
  }
  return {
    ...config,
    reporters: config.reporters ?? defaultPreset.reporters,
    // The plugin runs every test when coverage is collected.
    collectCoverage: config.collectCoverage ?? defaultPreset.collectCoverage,
  }
}

/**
 * Wraps a Jest config with Blacksmith selective execution: on a Blacksmith
 * runner, Jest skips the test files a change cannot affect. Anywhere else,
 * every test runs.
 * See https://docs.blacksmith.sh/blacksmith-selective-execution/jest
 *
 * The config is returned as is off a Blacksmith runner, on Node.js versions
 * the plugin does not support, and when custom engines are used.
 *
 * @param config a Jest config, or a function returning one
 */
function withBlacksmith(config) {
  if (!isBlacksmithRunner() || !isNodeSupported() || customEngineEnvVars.some((name) => process.env[name])) {
    return config
  }

  const blacksmith = require('@useblacksmith/jest')

  return blacksmith.withBlacksmith(
    typeof config === 'function' ? async () => withPresetOptions(await config()) : withPresetOptions(config),
    {
      dependencies,
      // JSON keeps an unset variable (`null`) apart from an empty one.
      cacheKey: JSON.stringify(variantEnvVars.map((name) => process.env[name] ?? null)),
    },
  )
}

module.exports = { withBlacksmith }
