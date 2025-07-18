import { Request, Response } from 'express';
import { reportGenerationService, ReportRequest } from '../services/reportGenerationService';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';
import * as fs from 'fs';
import * as path from 'path';

export class ReportController {
    /**
     * Generate a new report
     */
    async generateReport(req: Request, res: Response): Promise<Response | void> {
        try {
            const { format, filters, templateId, customTitle, includeCharts } = req.body;

            if (!format || !['csv', 'pdf'].includes(format)) {
                res.status(400).json({
                    success: false,
                    message: 'Invalid format. Must be csv or pdf'
                });
                return;
            }

            const reportRequest: ReportRequest = {
                templateId,
                format,
                filters,
                customTitle,
                includeCharts,
                requestedBy: req.user?.email || 'unknown'
            };

            let report;
            if (format === 'csv') {
                report = await reportGenerationService.generateCSVReport(reportRequest);
            } else {
                report = await reportGenerationService.generatePDFReport(reportRequest);
            }

            // Log the report generation
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'GENERATE_REPORT',
                    'Report',
                    {
                        metadata: {
                            format,
                            templateId,
                            reportId: report.id,
                            fileSize: report.fileSize
                        },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    report: {
                        id: report.id,
                        format: report.format,
                        title: report.title,
                        fileSize: report.fileSize,
                        generatedAt: report.generatedAt,
                        expiresAt: report.expiresAt
                    }
                }
            });
        } catch (error) {
            logger.error('Error generating report:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to generate report',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Download a generated report
     */
    async downloadReport(req: Request, res: Response): Promise<Response | void> {
        try {
            const { reportId } = req.params;

            if (!reportId) {
                return res.status(400).json({
                    success: false,
                    message: 'Report ID is required'
                });
            }

            const reportFile = await reportGenerationService.getReportFile(reportId);

            if (!reportFile || !fs.existsSync(reportFile.filePath)) {
                return res.status(404).json({
                    success: false,
                    message: 'Report not found or has expired'
                });
            }

            // Log the download
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'DOWNLOAD_REPORT',
                    'Report',
                    {
                        metadata: { reportId, filename: reportFile.filename },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            // Set appropriate headers for file download
            const fileExtension = path.extname(reportFile.filename);
            const contentType = fileExtension === '.csv' ? 'text/csv' : 'application/pdf';

            res.setHeader('Content-Type', contentType);
            res.setHeader('Content-Disposition', `attachment; filename="${reportFile.filename}"`);

            // Stream the file
            const fileStream = fs.createReadStream(reportFile.filePath);
            fileStream.pipe(res);

        } catch (error) {
            logger.error('Error downloading report:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to download report',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get available report templates
     */
    async getReportTemplates(req: Request, res: Response): Promise<Response | void> {
        try {
            const templates = reportGenerationService.getDefaultTemplates();

            res.json({
                success: true,
                data: {
                    templates
                }
            });
        } catch (error) {
            logger.error('Error getting report templates:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get report templates',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Schedule a report for regular generation
     */
    async scheduleReport(req: Request, res: Response): Promise<Response | void> {
        try {
            const { templateId, format, filters, schedule, recipients } = req.body;

            if (!templateId || !format || !schedule) {
                return res.status(400).json({
                    success: false,
                    message: 'Template ID, format, and schedule are required'
                });
            }

            // For now, we'll just acknowledge the request
            // In a full implementation, you'd store this in a database and use a job scheduler
            const scheduledReport = {
                id: `scheduled-${Date.now()}`,
                templateId,
                format,
                filters,
                schedule,
                recipients: recipients || [],
                createdBy: req.user?.email || 'unknown',
                createdAt: new Date(),
                status: 'active'
            };

            // Log the scheduled report creation
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'SCHEDULE_REPORT',
                    'Report',
                    {
                        metadata: {
                            templateId,
                            format,
                            schedule,
                            scheduledReportId: scheduledReport.id
                        },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            res.json({
                success: true,
                data: {
                    scheduledReport
                },
                message: 'Report scheduled successfully'
            });
        } catch (error) {
            logger.error('Error scheduling report:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to schedule report',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Share a report via email
     */
    async shareReport(req: Request, res: Response): Promise<Response | void> {
        try {
            const { reportId } = req.params;
            const { recipients, message } = req.body;

            if (!reportId || !recipients || !Array.isArray(recipients) || recipients.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Report ID and recipients are required'
                });
            }

            const reportFile = await reportGenerationService.getReportFile(reportId);

            if (!reportFile || !fs.existsSync(reportFile.filePath)) {
                return res.status(404).json({
                    success: false,
                    message: 'Report not found or has expired'
                });
            }

            // Share the report via email
            const shareResult = await reportGenerationService.shareReportViaEmail(
                reportId,
                reportFile,
                recipients,
                req.user?.email || 'unknown',
                message
            );

            // Log the share action
            if (req.user) {
                await AuditLog.logActivity(
                    req.user._id,
                    'SHARE_REPORT',
                    'Report',
                    {
                        metadata: {
                            reportId,
                            recipients: recipients.length,
                            filename: reportFile.filename,
                            success: shareResult.success
                        },
                        ipAddress: req.ip || 'unknown',
                        userAgent: req.get('User-Agent') || 'unknown'
                    }
                );
            }

            if (shareResult.success) {
                res.json({
                    success: true,
                    message: `Report shared with ${recipients.length} recipient(s)`,
                    data: {
                        reportId,
                        recipients: recipients.length,
                        sharedAt: new Date()
                    }
                });
            } else {
                res.status(500).json({
                    success: false,
                    message: 'Failed to share report via email',
                    error: shareResult.error
                });
            }
        } catch (error) {
            logger.error('Error sharing report:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to share report',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get report generation history
     */
    async getReportHistory(req: Request, res: Response): Promise<Response | void> {
        try {
            const { page = 1, limit = 10 } = req.query;

            // For now, we'll return a mock history
            // In a full implementation, you'd query this from a database
            const mockHistory = [
                {
                    id: 'report-1',
                    title: 'Cost Analytics Summary',
                    format: 'csv',
                    generatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
                    generatedBy: req.user?.email,
                    fileSize: 15420,
                    downloadCount: 3,
                    status: 'available'
                },
                {
                    id: 'report-2',
                    title: 'Provider Breakdown Report',
                    format: 'pdf',
                    generatedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
                    generatedBy: req.user?.email,
                    fileSize: 245680,
                    downloadCount: 1,
                    status: 'available'
                }
            ];

            res.json({
                success: true,
                data: {
                    reports: mockHistory,
                    pagination: {
                        page: parseInt(page as string),
                        limit: parseInt(limit as string),
                        total: mockHistory.length,
                        pages: Math.ceil(mockHistory.length / parseInt(limit as string))
                    }
                }
            });
        } catch (error) {
            logger.error('Error getting report history:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get report history',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Delete a generated report
     */
    async deleteReport(req: Request, res: Response): Promise<Response | void> {
        try {
            const { reportId } = req.params;

            if (!reportId) {
                return res.status(400).json({
                    success: false,
                    message: 'Report ID is required'
                });
            }

            const reportFile = await reportGenerationService.getReportFile(reportId);

            if (reportFile && fs.existsSync(reportFile.filePath)) {
                fs.unlinkSync(reportFile.filePath);

                // Log the deletion
                if (req.user) {
                    await AuditLog.logActivity(
                        req.user._id,
                        'DELETE_REPORT',
                        'Report',
                        {
                            metadata: { reportId, filename: reportFile.filename },
                            ipAddress: req.ip || 'unknown',
                            userAgent: req.get('User-Agent') || 'unknown'
                        }
                    );
                }

                res.json({
                    success: true,
                    message: 'Report deleted successfully'
                });
            } else {
                res.status(404).json({
                    success: false,
                    message: 'Report not found'
                });
            }
        } catch (error) {
            logger.error('Error deleting report:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete report',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}

export const reportController = new ReportController();