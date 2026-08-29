'use strict';
/**
 * DocDriftLog — Mongoose model
 * Stores the result of each AI doc-to-code drift analysis run.
 */
const mongoose = require('mongoose');

const DocDriftLogSchema = new mongoose.Schema({
  projectId:         { type: String, required: true, index: true },
  author:            { type: String, default: 'unknown' },
  commitHash:        { type: String, default: 'unknown' },
  commitMessage:     { type: String, default: '' },
  commitDiff:        { type: String, required: true },
  currentReadme:     { type: String, required: true },
  hasDrift:          { type: Boolean, required: true },
  explanation:       { type: String, default: '' },
  suggestedDocPatch: { type: String, default: '' },
  status: {
    type: String,
    enum: ['Pending', 'Resolved', 'Dismissed'],
    default: 'Pending',
  },
  timestamp: { type: Date, default: Date.now },
});

// Compound index for efficient project-scoped queries sorted by time
DocDriftLogSchema.index({ projectId: 1, timestamp: -1 });

module.exports = mongoose.model('DocDriftLog', DocDriftLogSchema);
