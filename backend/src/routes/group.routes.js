import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/auth.js';
import * as controller from '../controllers/group.controller.js';

const router = Router();
router.use(requireAuth);
router.get('/', asyncHandler(controller.listGroups));
router.post('/', asyncHandler(controller.createGroup));
router.get('/history', asyncHandler(controller.history));
router.get('/:groupId', asyncHandler(controller.getGroup));
router.patch('/:groupId', asyncHandler(controller.updateGroup));
router.delete('/:groupId', asyncHandler(controller.deleteGroup));
router.patch('/:groupId/pin', asyncHandler(controller.pinGroup));
router.post('/:groupId/tasks', asyncHandler(controller.addTask));
router.patch('/:groupId/tasks/:taskId', asyncHandler(controller.updateTask));
router.delete('/:groupId/tasks/:taskId', asyncHandler(controller.deleteTask));
export default router;
