const { withBlacksmith } = require('../../helpers/test/withBlacksmith')

module.exports = withBlacksmith({
  preset: '../../helpers/test/presets/withSnapshotSerializer.js',
})
