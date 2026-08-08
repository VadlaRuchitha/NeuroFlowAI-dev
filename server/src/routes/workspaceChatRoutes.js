import { Router } from 'express';
import { listChat, listThreadMessages, sendMessage } from '../controllers/chatController.js';
import { authenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router({ mergeParams: true });
router.use(authenticate);
router.get('/', asyncHandler(listChat));
router.get('/:threadId/messages', asyncHandler(listThreadMessages));
router.post('/', asyncHandler(sendMessage));
export default router;
