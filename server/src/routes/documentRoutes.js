import { Router } from 'express';
import { reprocessDocument } from '../controllers/documentController.js';
import { authenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.post('/:id/reprocess', authenticate, asyncHandler(reprocessDocument));
export default router;
