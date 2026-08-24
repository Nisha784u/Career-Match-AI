import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";
import { getData } from "pdf-parse/worker";

PDFParse.setWorker(getData());

export async function extractResumeText(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
): Promise<string> {
  const extension = fileName.toLowerCase().split(".").pop();

  if (extension === "pdf" || mimeType === "application/pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result.text.trim();
    } finally {
      await parser.destroy();
    }
  }

  if (
    extension === "docx" ||
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }

  if (extension === "doc" || mimeType === "application/msword") {
    throw new Error("Legacy .doc files are not supported. Please upload PDF or DOCX.");
  }

  return buffer.toString("utf8").trim();
}