'use strict';
/**
 * GraphTopology — stores the scanned project node/edge graph.
 * Rebuilt on demand by POST /api/graph/build.
 */
const mongoose = require('mongoose');

const GraphTopologySchema = new mongoose.Schema({
  projectId: { type: String, required: true, index: true },
  nodes:     { type: [mongoose.Schema.Types.Mixed], default: [] },
  edges:     { type: [mongoose.Schema.Types.Mixed], default: [] },
  builtAt:   { type: Date, default: Date.now },
});

module.exports = mongoose.model('GraphTopology', GraphTopologySchema);
