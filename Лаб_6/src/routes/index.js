import { Router } from 'express';
import * as homeController from '../controllers/homeController.js';
import * as locationController from '../controllers/locationController.js';
import * as workspaceController from '../controllers/workspaceController.js';
import * as bookingController from '../controllers/bookingController.js';
import * as authController from '../controllers/authController.js';
import { ensureAuthenticated, requireRole } from '../middleware/auth.js';
import adminRouter from './admin.js';

const router = Router();

router.get('/', homeController.index);
router.get('/api', (req, res) => {
  res.render('api/docs.njk', { title: 'REST API — WorkNest' });
});

router.get('/locations', locationController.index);
router.get('/locations/:id', locationController.show);

router.get('/workspaces', workspaceController.index);
router.get('/workspaces/:id', workspaceController.show);

router.get('/login', authController.loginForm);
router.post('/login', authController.login);
router.get('/register', authController.registerForm);
router.post('/register', authController.register);
router.post('/logout', authController.logout);
router.get('/profile', ensureAuthenticated, authController.profile);

router.get('/bookings', ensureAuthenticated, bookingController.index);

router.use('/admin', ensureAuthenticated, requireRole('admin', 'manager'), adminRouter);

export default router;
