import { Router } from 'express';
import { diagnoseWorkspaceDocuments, listWorkspaceDocuments, uploadWorkspaceDocument } from '../controllers/documentController.js';
import { authenticate } from '../middleware/authenticate.js';
import { uploadDocument, uploadErrorHandler } from '../middleware/upload.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router({ mergeParams: true });
router.use(authenticate);
router.get('/', asyncHandler(listWorkspaceDocuments));
router.get('/diagnostics', asyncHandler(diagnoseWorkspaceDocuments));
router.post('/upload', uploadDocument, uploadErrorHandler, asyncHandler(uploadWorkspaceDocument));
export default router;
