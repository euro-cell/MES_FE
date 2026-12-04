export interface IQCExcelFile {
  id: number;
  fileName: string;
  /** byte */
  fileSize: number;
  uploadedBy: string | null;
  uploadedAt: string;
}
