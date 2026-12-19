import mongoose from 'mongoose';

const benchmarkRunSchema = new mongoose.Schema(
  {
    query: {
      type: String,
      default: '',
    },
    searchType: {
      type: String,
      enum: ['prefix', 'token', 'filter'],
      required: true,
    },
    filters: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    iterations: {
      type: Number,
      required: true,
    },
    warmupRuns: {
      type: Number,
      required: true,
    },
    catalogSize: {
      type: Number,
      required: true,
    },
    variants: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    comparisons: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

benchmarkRunSchema.index({ createdAt: -1 });

export const BenchmarkRun =
  mongoose.models.BenchmarkRun || mongoose.model('BenchmarkRun', benchmarkRunSchema);
