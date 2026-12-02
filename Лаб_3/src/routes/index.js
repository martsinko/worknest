import { Router } from 'express';
import * as homeController from '../controllers/homeController.js';
import * as locationController from '../controllers/locationController.js';
import * as workspaceController from '../controllers/workspaceController.js';
import * as bookingController from '../controllers/bookingController.js';
import adminRouter from './admin.js';

const router = Router();

router.get('/', homeController.index);
router.use('/admin', adminRouter);

router.get('/locations', locationController.index);
router.get('/locations/:id', locationController.show);

router.get('/workspaces', workspaceController.index);
router.get('/workspaces/:id', workspaceController.show);

router.get('/bookings', bookingController.index);

export default router;
