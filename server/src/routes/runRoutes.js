import { Router } from 'express';
import { getRun } from '../controllers/workflowController.js';
import { authenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.get('/:id', authenticate, asyncHandler(getRun));
export default router;
