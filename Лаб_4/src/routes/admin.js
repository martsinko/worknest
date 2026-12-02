import { Router } from 'express';
import { dashboard } from '../controllers/adminController.js';
import { registerAdminRoutes } from '../lib/crud.js';

const router = Router();

router.get('/', dashboard);
registerAdminRoutes(router);

export default router;
