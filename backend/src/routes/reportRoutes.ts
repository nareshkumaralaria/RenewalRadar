import { Router } from 'express';
import { reportController } from '../controllers/reportController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// Apply authentication to all report routes
router.use(authenticate);

// Report generation routes - accessible by admins and super admins
router.post('/generate',
    authorize(['admin', 'super_admin']),
    reportController.generateReport.bind(reportController)
);

router.get('/download/:reportId',
    authorize(['admin', 'super_admin', 'developer']), // Developers can download reports
    reportController.downloadReport.bind(reportController)
);

router.get('/templates',
    authorize(['admin', 'super_admin']),
    reportController.getReportTemplates.bind(reportController)
);

router.post('/schedule',
    authorize(['admin', 'super_admin']),
    reportController.scheduleReport.bind(reportController)
);

router.post('/share/:reportId',
    authorize(['admin', 'super_admin']),
    reportController.shareReport.bind(reportController)
);

router.get('/history',
    authorize(['admin', 'super_admin']),
    reportController.getReportHistory.bind(reportController)
);

router.delete('/:reportId',
    authorize(['admin', 'super_admin']),
    reportController.deleteReport.bind(reportController)
);

export default router;