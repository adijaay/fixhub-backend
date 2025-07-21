import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as PDFParser from 'pdf2json';
@Injectable()
export class PdfParserService {
  async parsePdf(filePath: string): Promise<string> {
    const pdfParser = new (PDFParser as any)(null, 1);
    const absolutePath = path.resolve(filePath);
    if (!fs.existsSync(absolutePath)) {
      return 'File tidak ditemukan';
    }

    return new Promise((resolve, reject) => {
      pdfParser.on('pdfParser_dataError', (err) => reject(err.parserError));
      pdfParser.on('pdfParser_dataReady', () => {
        const text = pdfParser.getRawTextContent(); // Gunakan metode getRawTextContent
        resolve(text);
      });

      // if (!fs.existsSync(absolutePath)) {
      //   reject(new Error('File not found'));
      // }

      pdfParser.loadPDF(absolutePath);
    });
  }
}
