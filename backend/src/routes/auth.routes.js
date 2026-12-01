import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import * as controller from '../controllers/auth.controller.js';

const router = Router();
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false });
router.post('/register', authLimit, asyncHandler(controller.register));
router.post('/login', authLimit, asyncHandler(controller.login));
router.post('/logout', requireAuth, asyncHandler(controller.logout));
router.post('/logout-all', requireAuth, asyncHandler(controller.logoutAll));
router.get('/me', requireAuth, asyncHandler(controller.me));
router.patch('/profile', requireAuth, asyncHandler(controller.updateProfile));
router.get('/sessions', requireAuth, asyncHandler(controller.listSessions));
router.delete('/sessions/:id', requireAuth, asyncHandler(controller.revokeSession));
export default router;
