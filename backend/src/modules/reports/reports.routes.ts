import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { roleGuard } from '../../middleware/roleGuard.js';
import { validate } from '../../middleware/validate.js';
import {
  reportDateRangeSchema,
  leadsOverTimeQuerySchema,
  exportCsvQuerySchema,
} from './reports.schemas.js';
import {
  getSummaryHandler,
  getLeadsBySourceHandler,
  getFunnelHandler,
  getLeadsOverTimeHandler,
  getDoctorWorkloadHandler,
  getNoShowsHandler,
  getTopStaffHandler,
  getMySummaryHandler,
  exportCsvHandler,
} from './reports.controller.js';

const router = Router();

router.use(requireAuth);

// Staff and Admin: Summary, Leads by source, Funnel
router.get(
  '/summary',
  roleGuard('staff', 'admin'),
  validate(reportDateRangeSchema, 'query'),
  getSummaryHandler
);

router.get(
  '/leads-by-source',
  roleGuard('staff', 'admin'),
  validate(reportDateRangeSchema, 'query'),
  getLeadsBySourceHandler
);

router.get(
  '/funnel',
  roleGuard('staff', 'admin'),
  validate(reportDateRangeSchema, 'query'),
  getFunnelHandler
);

// Admin only: Leads over time, Doctor workload, No shows, Top staff, CSV Export
router.get(
  '/leads-over-time',
  roleGuard('admin'),
  validate(leadsOverTimeQuerySchema, 'query'),
  getLeadsOverTimeHandler
);

router.get(
  '/doctor-workload',
  roleGuard('admin'),
  validate(reportDateRangeSchema, 'query'),
  getDoctorWorkloadHandler
);

router.get(
  '/no-shows',
  roleGuard('admin'),
  validate(reportDateRangeSchema, 'query'),
  getNoShowsHandler
);

router.get(
  '/top-staff',
  roleGuard('admin'),
  validate(reportDateRangeSchema, 'query'),
  getTopStaffHandler
);

router.get(
  '/export.csv',
  roleGuard('admin'),
  validate(exportCsvQuerySchema, 'query'),
  exportCsvHandler
);

// Doctor only: My Summary
router.get(
  '/my-summary',
  roleGuard('doctor'),
  validate(reportDateRangeSchema, 'query'),
  getMySummaryHandler
);

export const reportsRouter = router;
