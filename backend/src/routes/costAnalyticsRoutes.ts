import { Router } from 'express';
import { costAnalyticsController } from '../controllers/costAnalyticsController';
import { authenticate, requireAdmin, authorize } from '../middleware/auth';

const router = Router();

// Cost analytics routes - accessible by admins and super admins
router.get('/analytics',
    authenticate,
    authorize(['admin', 'super_admin']),
    costAnalyticsController.getCostAnalytics.bind(costAnalyticsController)
);

router.get('/breakdown/provider',
    authenticate,
    authorize(['admin', 'super_admin']),
    costAnalyticsController.getCostBreakdownByProvider.bind(costAnalyticsController)
);

router.get('/breakdown/plan',
    authenticate,
    authorize(['admin', 'super_admin']),
    costAnalyticsController.getCostBreakdownByPlan.bind(costAnalyticsController)
);

router.get('/trends',
    authenticate,
    authorize(['admin', 'super_admin']),
    costAnalyticsController.getMonthlyTrends.bind(costAnalyticsController)
);

router.get('/forecast',
    authenticate,
    authorize(['admin', 'super_admin']),
    costAnalyticsController.getCostForecast.bind(costAnalyticsController)
);

router.get('/summary',
    authenticate,
    authorize(['admin', 'super_admin', 'developer']), // Developers can view summary
    costAnalyticsController.getCostSummary.bind(costAnalyticsController)
);

export default router;