// import { BadRequestException, Injectable, Logger } from '@nestjs/common';
// import * as csv from 'csv-parser';
// import { PrismaService } from 'src/prisma';
// import { Readable } from 'stream';
// import * as XLSX from 'xlsx';
// import { ProjectImportResponseDto } from './dto/project-import-response.dto';

// @Injectable()
// export class ProjectImportService {
//     private readonly logger = new Logger(ProjectImportService.name);

//     constructor(private readonly prisma: PrismaService) { }

//     async importFromFile(file: Express.Multer.File): Promise<ProjectImportResponseDto> {
//         this.logger.log(`Starting import from file: ${file.originalname}`);

//         const response: ProjectImportResponseDto = {
//             success: false,
//             totalRecords: 0,
//             successfulImports: 0,
//             failedImports: 0,
//             errors: [],
//             duplicateProjects: [],
//             message: '',
//         };

//         try {
//             // Parse file berdasarkan type
//             const rawData = await this.parseFile(file);
//             response.totalRecords = rawData.length;

//             if (rawData.length === 0) {
//                 response.message = 'No data found in the file';
//                 return response;
//             }

//             // Validasi dan transform data
//             const { validData, errors } = await this.validateAndTransformData(rawData);
//             response.errors = errors;
//             response.failedImports = errors.length;

//             if (validData.length === 0) {
//                 response.message = 'No valid records found to import';
//                 return response;
//             }

//             // Check duplikat
//             const { uniqueData, duplicates } = await this.checkDuplicates(validData);
//             response.duplicateProjects = duplicates;

//             if (uniqueData.length === 0) {
//                 response.message = 'All records are duplicates';
//                 return response;
//             }

//             // Bulk insert menggunakan Prisma
//             const insertResult = await this.bulkInsertProjects(uniqueData);
//             response.successfulImports = insertResult.count;
//             response.success = insertResult.count > 0;
//             response.message = `Import completed. ${response.successfulImports} records imported successfully.`;

//             return response;
//         } catch (error) {
//             this.logger.error(`Import failed: ${error.message}`, error.stack);
//             response.message = `Import failed: ${error.message}`;
//             return response;
//         }
//     }

//     private async parseFile(file: Express.Multer.File): Promise<any[]> {
//         const { mimetype, buffer } = file;

//         if (mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
//             return this.parseCsvFile(buffer);
//         } else if (
//             mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
//             file.originalname.endsWith('.xlsx')
//         ) {
//             return this.parseXlsxFile(buffer);
//         } else {
//             throw new BadRequestException('Unsupported file type. Please upload CSV or XLSX file.');
//         }
//     }

//     private async parseCsvFile(buffer: Buffer): Promise<any[]> {
//         return new Promise((resolve, reject) => {
//             const results: any[] = [];
//             const stream = Readable.from(buffer.toString());

//             stream
//                 .pipe(csv({
//                     skipEmptyLines: true,
//                     headers: true,
//                 }))
//                 .on('data', (data) => {
//                     const cleanData = this.cleanRowData(data);
//                     if (Object.keys(cleanData).length > 0) {
//                         results.push(cleanData);
//                     }
//                 })
//                 .on('end', () => resolve(results))
//                 .on('error', (error) => reject(error));
//         });
//     }

//     private parseXlsxFile(buffer: Buffer): any[] {
//         try {
//             const workbook = XLSX.read(buffer, {
//                 type: 'buffer',
//                 cellDates: true,
//                 cellNF: false,
//             });

//             const sheetName = workbook.SheetNames[0];
//             if (!sheetName) {
//                 throw new BadRequestException('No worksheets found in XLSX file');
//             }

//             const worksheet = workbook.Sheets[sheetName];
//             const jsonData = XLSX.utils.sheet_to_json(worksheet, {
//                 defval: '',
//                 blankrows: false,
//             });

//             return jsonData.map(row => this.cleanRowData(row));
//         } catch (error) {
//             throw new BadRequestException(`Failed to parse XLSX file: ${error.message}`);
//         }
//     }

//     private async bulkInsertProjects(data: any[]) {
//         try {
//             // Menggunakan Prisma createMany untuk bulk insert
//             return await this.prisma.project.createMany({
//                 data: data.map(project => ({
//                     ...project,
//                     created_at: new Date(),
//                 })),
//                 skipDuplicates: true,
//             });
//         } catch (error) {
//             this.logger.error('Bulk insert failed:', error);

//             // Fallback: insert satu per satu untuk error yang lebih spesifik
//             let successCount = 0;
//             for (const project of data) {
//                 try {
//                     await this.prisma.project.create({
//                         data: {
//                             ...project,
//                             created_at: new Date(),
//                         },
//                     });
//                     successCount++;
//                 } catch (individualError) {
//                     this.logger.warn(`Failed to insert project ${project.name}:`, individualError.message);
//                 }
//             }

//             return { count: successCount };
//         }
//     }

//     // Template generation methods
//     async generateCsvTemplate(): Promise<Buffer> {
//         const templateFields = this.getTemplateFields();

//         const headers = templateFields.map(field => field.label);
//         const sampleRows = [
//             this.createSampleRow(templateFields),
//             this.createSampleRow(templateFields, true),
//         ];

//         const csvContent = [
//             headers.join(','),
//             ...sampleRows.map(row =>
//                 templateFields.map(field => {
//                     const value = row[field.field] || '';
//                     return typeof value === 'string' && (value.includes(',') || value.includes('"'))
//                         ? `"${value.replace(/"/g, '""')}"`
//                         : value;
//                 }).join(',')
//             )
//         ].join('\n');

//         return Buffer.from(csvContent, 'utf-8');
//     }

//     async generateXlsxTemplate(): Promise<Buffer> {
//         const templateFields = this.getTemplateFields();
//         const workbook = XLSX.utils.book_new();

//         const headers = templateFields.map(field => field.label);
//         const sampleData = [
//             this.createSampleRow(templateFields),
//             this.createSampleRow(templateFields, true),
//         ];

//         const worksheetData = [
//             headers,
//             ...sampleData.map(row =>
//                 templateFields.map(field => row[field.field] || '')
//             )
//         ];

//         const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

//         // Set column widths
//         const colWidths = templateFields.map(field => ({
//             wch: Math.max(field.label.length, 15)
//         }));
//         worksheet['!cols'] = colWidths;

//         XLSX.utils.book_append_sheet(workbook, worksheet, 'Project Template');

//         // Add instructions worksheet
//         const instructionsData = [
//             ['Project Import Template Instructions'],
//             [''],
//             ['Field Descriptions:'],
//             ['Field Name', 'Description', 'Required', 'Type', 'Example Values'],
//             ...templateFields.map(field => [
//                 field.label,
//                 this.getFieldDescription(field.field),
//                 field.required ? 'Yes' : 'No',
//                 field.type,
//                 field.example || field.enumValues?.join(', ') || ''
//             ])
//         ];

//         const instructionsWorksheet = XLSX.utils.aoa_to_sheet(instructionsData);
//         XLSX.utils.book_append_sheet(workbook, instructionsWorksheet, 'Instructions');

//         return XLSX.write(workbook, {
//             type: 'buffer',
//             bookType: 'xlsx',
//         }) as Buffer;
//     }

//     getTemplateFields(): TemplateField[] {
//         return [
//             {
//                 field: 'project_number',
//                 label: 'Project Number',
//                 required: false,
//                 type: 'string',
//                 example: 'PRJ-2024-001'
//             },
//             {
//                 field: 'name',
//                 label: 'Project Name',
//                 required: true,
//                 type: 'string',
//                 example: 'Customer Portal Development'
//             },
//             // ... semua field lainnya
//         ];
//     }

//     // ==================== EXPORT METHODS ====================

//     async exportToCSV(queryDto: ProjectExportQueryDto): Promise<ExportResult> {
//         this.logger.log('Starting CSV export with filters:', queryDto);

//         try {
//             const filters = this.buildExportFilters(queryDto);
//             const projects = await this.getProjectsForExport(filters);

//             if (projects.length === 0) {
//                 throw new BadRequestException('No projects found matching the specified criteria');
//             }

//             const templateFields = this.getTemplateFields();
//             const headers = templateFields.map(field => field.label);

//             // Convert projects to CSV rows
//             const csvRows = projects.map(project =>
//                 templateFields.map(field => {
//                     const value = this.formatValueForExport(project[field.field], field.type);
//                     // Escape commas and quotes in CSV
//                     return typeof value === 'string' && (value.includes(',') || value.includes('"'))
//                         ? `"${value.replace(/"/g, '""')}"`
//                         : value;
//                 }).join(',')
//             );

//             // Combine headers and data
//             const csvContent = [
//                 headers.join(','),
//                 ...csvRows
//             ].join('\n');

//             const buffer = Buffer.from(csvContent, 'utf-8');

//             this.logger.log(`CSV export completed: ${projects.length} records exported`);

//             return {
//                 success: true,
//                 buffer,
//                 filename: `projects_export_${new Date().toISOString().split('T')[0]}.csv`,
//                 mimeType: 'text/csv',
//             };
//         } catch (error) {
//             this.logger.error(`CSV export failed: ${error.message}`, error.stack);
//             throw new BadRequestException(`CSV export failed: ${error.message}`);
//         }
//     }

//     async exportToXLSX(queryDto: ProjectExportQueryDto): Promise<ExportResult> {
//         this.logger.log('Starting XLSX export with filters:', queryDto);

//         try {
//             const filters = this.buildExportFilters(queryDto);
//             const projects = await this.getProjectsForExport(filters);

//             if (projects.length === 0) {
//                 throw new BadRequestException('No projects found matching the specified criteria');
//             }

//             const templateFields = this.getTemplateFields();
//             const headers = templateFields.map(field => field.label);

//             // Create workbook and main worksheet
//             const workbook = XLSX.utils.book_new();

//             // Convert projects to worksheet data
//             const worksheetData = [
//                 headers,
//                 ...projects.map(project =>
//                     templateFields.map(field =>
//                         this.formatValueForExport(project[field.field], field.type)
//                     )
//                 )
//             ];

//             const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

//             // Set column widths for better readability
//             const colWidths = templateFields.map(field => ({
//                 wch: Math.max(field.label.length, 20)
//             }));
//             worksheet['!cols'] = colWidths;

//             // Add main worksheet
//             XLSX.utils.book_append_sheet(workbook, worksheet, 'Projects Export');

//             // Add summary worksheet
//             const summaryData = await this.generateExportSummary(projects);
//             const summaryWorksheet = XLSX.utils.aoa_to_sheet(summaryData);
//             XLSX.utils.book_append_sheet(workbook, summaryWorksheet, 'Summary');

//             // Generate buffer
//             const buffer = XLSX.write(workbook, {
//                 type: 'buffer',
//                 bookType: 'xlsx',
//             }) as Buffer;

//             this.logger.log(`XLSX export completed: ${projects.length} records exported`);

//             return {
//                 success: true,
//                 buffer,
//                 filename: `projects_export_${new Date().toISOString().split('T')[0]}.xlsx`,
//                 mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
//             };
//         } catch (error) {
//             this.logger.error(`XLSX export failed: ${error.message}`, error.stack);
//             throw new BadRequestException(`XLSX export failed: ${error.message}`);
//         }
//     }

//     async previewExportData(queryDto: ProjectExportQueryDto) {
//         const filters = this.buildExportFilters(queryDto);

//         // Get total count
//         const totalCount = await this.prisma.project.count({
//             where: this.buildPrismaWhereClause(filters),
//         });

//         // Get preview data (first 10 records)
//         const previewData = await this.getProjectsForExport({
//             ...filters,
//             limit: 10,
//             offset: 0,
//         });

//         return {
//             totalRecords: totalCount,
//             previewRecords: previewData.length,
//             sampleData: previewData,
//             filters: queryDto,
//             estimatedFileSize: this.estimateExportFileSize(totalCount),
//         };
//     }

//     private buildExportFilters(queryDto: ProjectExportQueryDto): ExportFilters {
//         return {
//             status: queryDto.status,
//             phase: queryDto.phase,
//             risk: queryDto.risk,
//             createdFrom: queryDto.created_from ? new Date(queryDto.created_from) : undefined,
//             createdTo: queryDto.created_to ? new Date(queryDto.created_to) : undefined,
//             startDateFrom: queryDto.start_date_from ? new Date(queryDto.start_date_from) : undefined,
//             startDateTo: queryDto.start_date_to ? new Date(queryDto.start_date_to) : undefined,
//             search: queryDto.search,
//             limit: queryDto.limit || 1000,
//             offset: queryDto.offset || 0,
//         };
//     }

//     private buildPrismaWhereClause(filters: ExportFilters) {
//         const whereClause: any = {};

//         if (filters.status) {
//             whereClause.status = filters.status;
//         }

//         if (filters.phase) {
//             whereClause.phase = filters.phase;
//         }

//         if (filters.risk) {
//             whereClause.risk = filters.risk;
//         }

//         if (filters.createdFrom || filters.createdTo) {
//             whereClause.created_at = {};
//             if (filters.createdFrom) {
//                 whereClause.created_at.gte = filters.createdFrom;
//             }
//             if (filters.createdTo) {
//                 whereClause.created_at.lte = filters.createdTo;
//             }
//         }

//         if (filters.startDateFrom || filters.startDateTo) {
//             whereClause.start_date = {};
//             if (filters.startDateFrom) {
//                 whereClause.start_date.gte = filters.startDateFrom;
//             }
//             if (filters.startDateTo) {
//                 whereClause.start_date.lte = filters.startDateTo;
//             }
//         }

//         if (filters.search) {
//             whereClause.OR = [
//                 { name: { contains: filters.search, mode: 'insensitive' } },
//                 { project_number: { contains: filters.search, mode: 'insensitive' } },
//                 { desc: { contains: filters.search, mode: 'insensitive' } },
//             ];
//         }

//         return whereClause;
//     }

//     private async getProjectsForExport(filters: ExportFilters): Promise<ProjectExportData[]> {
//         const projects = await this.prisma.project.findMany({
//             where: this.buildPrismaWhereClause(filters),
//             orderBy: { created_at: 'desc' },
//             take: filters.limit,
//             skip: filters.offset,
//         });

//         return projects.map(project => ({
//             ...project,
//             // Format dates for export
//             start_date: project.start_date ? this.formatDateForExport(project.start_date) : undefined,
//             end_date: project.end_date ? this.formatDateForExport(project.end_date) : undefined,
//             solution_start: project.solution_start ? this.formatDateForExport(project.solution_start) : undefined,
//             solution_end: project.solution_end ? this.formatDateForExport(project.solution_end) : undefined,
//             mou_date: project.mou_date ? this.formatDateForExport(project.mou_date) : undefined,
//             poc_start: project.poc_start ? this.formatDateForExport(project.poc_start) : undefined,
//             poc_end: project.poc_end ? this.formatDateForExport(project.poc_end) : undefined,
//             kickoff: project.kickoff ? this.formatDateForExport(project.kickoff) : undefined,
//             final_uat: project.final_uat ? this.formatDateForExport(project.final_uat) : undefined,
//             go_live: project.go_live ? this.formatDateForExport(project.go_live) : undefined,
//             baso_date: project.baso_date ? this.formatDateForExport(project.baso_date) : undefined,
//             bast_date: project.bast_date ? this.formatDateForExport(project.bast_date) : undefined,
//             created_at: this.formatDateForExport(project.created_at),
//             updated_at: project.updated_at ? this.formatDateForExport(project.updated_at) : undefined,
//         }));
//     }

//     private formatValueForExport(value: any, fieldType: string): string {
//         if (value === null || value === undefined) {
//             return '';
//         }

//         if (fieldType === 'date' && value instanceof Date) {
//             return this.formatDateForExport(value);
//         }

//         if (fieldType === 'number' && typeof value === 'number') {
//             return value.toString();
//         }

//         return String(value);
//     }

//     private formatDateForExport(date: Date): string {
//         return date.toISOString().split('T')[0]; // YYYY-MM-DD format
//     }

//     private async generateExportSummary(projects: ProjectExportData[]): Promise<any[][]> {
//         const summary = [
//             ['Export Summary'],
//             [''],
//             ['Total Records', projects.length.toString()],
//             ['Export Date', new Date().toISOString()],
//             [''],
//             ['Status Distribution:'],
//         ];

//         // Calculate status distribution
//         const statusCounts = projects.reduce((acc, project) => {
//             const status = project.status || 'Unknown';
//             acc[status] = (acc[status] || 0) + 1;
//             return acc;
//         }, {} as Record<string, number>);

//         Object.entries(statusCounts).forEach(([status, count]) => {
//             summary.push([status, count.toString()]);
//         });

//         summary.push(['']);
//         summary.push(['Phase Distribution:']);

//         // Calculate phase distribution
//         const phaseCounts = projects.reduce((acc, project) => {
//             const phase = project.phase || 'Unknown';
//             acc[phase] = (acc[phase] || 0) + 1;
//             return acc;
//         }, {} as Record<string, number>);

//         Object.entries(phaseCounts).forEach(([phase, count]) => {
//             summary.push([phase, count.toString()]);
//         });

//         return summary;
//     }

//     private estimateExportFileSize(recordCount: number): string {
//         // Rough estimate: ~1KB per record for CSV, ~2KB per record for XLSX
//         const csvSizeKB = recordCount * 1;
//         const xlsxSizeKB = recordCount * 2;

//         return {
//             csv: `~${csvSizeKB}KB`,
//             xlsx: `~${xlsxSizeKB}KB`,
//         };
//     }

//     async getImportStats() {
//         const [totalProjects, recentProjects, statusDistribution] = await Promise.all([
//             this.prisma.project.count(),
//             this.prisma.project.count({
//                 where: {
//                     created_at: {
//                         gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
//                     },
//                 },
//             }),
//             this.prisma.project.groupBy({
//                 by: ['status'],
//                 _count: { status: true },
//             }),
//         ]);

//         return {
//             totalProjects,
//             recentProjects,
//             statusDistribution: statusDistribution.map(item => ({
//                 status: item.status || 'Unknown',
//                 count: item._count.status,
//             })),
//             lastUpdated: new Date().toISOString(),
//         };
//     }

//     // Template generation methods (same as before)...
//     async generateCsvTemplate(): Promise<Buffer> {
//         const templateFields = this.getTemplateFields();

//         const headers = templateFields.map(field => field.label);
//         const sampleRows = [
//             this.createSampleRow(templateFields),
//             this.createSampleRow(templateFields, true),
//         ];

//         const csvContent = [
//             headers.join(','),
//             ...sampleRows.map(row =>
//                 templateFields.map(field => {
//                     const value = row[field.field] || '';
//                     return typeof value === 'string' && (value.includes(',') || value.includes('"'))
//                         ? `"${value.replace(/"/g, '""')}"`
//                         : value;
//                 }).join(',')
//             )
//         ].join('\n');

//         return Buffer.from(csvContent, 'utf-8');
//     }

//     async generateXlsxTemplate(): Promise<Buffer> {
//         // Same implementation as before...
//         // (Template generation code from previous response)
//     }

//     getTemplateFields(): TemplateField[] {
//         // Same implementation as before...
//         // (Template fields definition from previous response)
//     }

//     // Helper methods...
//     private createSampleRow(templateFields: TemplateField[], alternative = false): any {
//         // Same implementation as before...
//     }

//     private getFieldDescription(fieldName: string): string {
//         // Same implementation as before...
//     }
// }

