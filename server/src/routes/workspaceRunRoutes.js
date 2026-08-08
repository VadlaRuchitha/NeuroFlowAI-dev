import { Router } from 'express';
import { createRun, listRuns } from '../controllers/workflowController.js';
import { authenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router({ mergeParams: true });
router.use(authenticate);
router.get('/', asyncHandler(listRuns));
router.post('/:type', asyncHandler(createRun));
export default router;
