const { withBlacksmith } = require('../../helpers/test/withBlacksmith')

module.exports = withBlacksmith({
  preset: '../../helpers/test/presets/default.js',
  snapshotSerializers: ['./src/test-utils/jestSnapshotSerializer'],
})
