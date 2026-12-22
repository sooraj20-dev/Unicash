const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/**
 * Validate and read a user-selected vehicle document (PDF or image) as a data URL.
 */
export function readDocumentFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      reject(new Error('File size must be under 5 MB'));
      return;
    }
    if (!ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
      reject(new Error('Only PDF, JPG, PNG, or WebP files are allowed'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read file'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Determine whether a stored document attachment is a PDF, image, or unknown.
 */
export function getDocumentFileKind(filePath?: string): 'pdf' | 'image' | 'unknown' {
  if (!filePath) return 'unknown';
  const lower = filePath.toLowerCase();
  if (lower.startsWith('data:application/pdf') || lower.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lower.startsWith('data:image/') ||
    /\.(jpe?g|png|webp|gif)(\?.*)?$/.test(lower)
  ) {
    return 'image';
  }
  return 'unknown';
}

/**
 * Build a clean download filename with an appropriate extension inferred from the data URL or path.
 */
export function getDocumentDownloadName(documentName: string, filePath?: string): string {
  const baseName = documentName.trim().replace(/[\\/:*?"<>|]+/g, '_') || 'document';
  if (!filePath) return baseName;

  const mimeMatch = /^data:([^;]+);/i.exec(filePath);
  const ext = mimeMatch ? MIME_TO_EXT[mimeMatch[1].toLowerCase()] : undefined;
  if (ext && !baseName.toLowerCase().endsWith(`.${ext}`)) {
    return `${baseName}.${ext}`;
  }
  return baseName;
}
