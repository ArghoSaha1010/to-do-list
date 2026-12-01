import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import * as controller from '../controllers/share.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/incoming', asyncHandler(controller.incoming));
router.post('/import/:shareId', asyncHandler(controller.importUserShare));
router.post('/import-link', asyncHandler(controller.importLink));
router.get('/groups/:groupId', asyncHandler(controller.listGroupShares));
router.post('/groups/:groupId/users', asyncHandler(controller.shareWithUser));
router.post('/groups/:groupId/links', asyncHandler(controller.createLink));
router.delete('/groups/:groupId/:shareId', asyncHandler(controller.revokeShare));
export default router;
