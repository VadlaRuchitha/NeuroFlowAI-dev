import { Router } from 'express';
import * as controller from '../controllers/workspaceController.js';
import { authenticate } from '../middleware/authenticate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
const router = Router();
router.use(authenticate);
router.route('/').get(asyncHandler(controller.list)).post(asyncHandler(controller.create));
router.route('/:id').get(asyncHandler(controller.get)).patch(asyncHandler(controller.update)).delete(asyncHandler(controller.remove));
export default router;
