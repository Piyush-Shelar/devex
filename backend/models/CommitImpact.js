'use strict';
/**
 * CommitImpact — stores per-commit Groq AI impact analysis.
 * One document per unique (projectId + commitHash) pair.
 */
const mongoose = require('mongoose');

const CommitImpactSchema = new mongoose.Schema({
  projectId:       { type: String, required: true, index: true },
  commitHash:      { type: String, required: true },   // full git SHA
  shortHash:       { type: String, required: true },   // 7-char short SHA
  message:         { type: String, default: '' },
  author:          { type: String, default: 'unknown' },
  time:            { type: String, default: '' },      // human-readable "2 min ago"
  files:           { type: [String], default: [] },    // changed file paths
  status:          { type: String, enum: ['clean', 'warning', 'breaking'], default: 'clean' },
  severity:        { type: String, enum: ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', null], default: null },
  changeType:      { type: String, default: 'FEATURE_ADD' },
  description:     { type: String, default: '' },
  targetNodeId:    { type: String, default: '' },
  affectedNodeIds: { type: [String], default: [] },
  affectedEdgeIds: { type: [String], default: [] },
  atRiskCount:     { type: Number,  default: 0 },
  rawDiff:         { type: String,  default: '' },     // truncated diff for diff panel
  timestamp:       { type: Date,    default: Date.now },
});

// Compound unique index to prevent duplicate analyses
CommitImpactSchema.index({ projectId: 1, commitHash: 1 }, { unique: true });

module.exports = mongoose.model('CommitImpact', CommitImpactSchema);
