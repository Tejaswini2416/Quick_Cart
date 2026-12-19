import { Router } from 'express';
import {
  runBenchmarkHandler,
  getQueryStatsHandler,
} from '../controllers/performanceController.js';
import { benchmarkLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.get('/benchmark', benchmarkLimiter, runBenchmarkHandler);
router.get('/query-stats', getQueryStatsHandler);

export default router;
