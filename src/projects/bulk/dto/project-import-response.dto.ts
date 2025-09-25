export class ProjectImportResponseDto {
    success: boolean;
    totalRecords: number;
    successfulImports: number;
    failedImports: number;
    errors: Array<{
        row: number;
        field: string;
        value: any;
        message: string;
    }>;
    duplicateProjects: string[];
    message: string;
}
