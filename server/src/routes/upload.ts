import { Router } from 'express';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function makeHtmlWrapper(bodyHtml: string): string {
  return `<div class="resume-root">${bodyHtml}</div>`;
}

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const { originalname, buffer, mimetype } = req.file;
    const ext = (originalname.split('.').pop() || '').toLowerCase();

    if (mimetype === 'text/plain' || ext === 'txt') {
      const text = buffer.toString('utf8');
      const html = makeHtmlWrapper(
        text
          .split(/\r?\n/)
          .map((line) => `<p>${line.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`) 
          .join('')
      );
      return res.json({ format: 'txt', html, meta: { name: originalname } });
    }

    if (mimetype === 'application/pdf' || ext === 'pdf') {
      const data = await pdfParse(buffer);
      const text = data.text;
      const html = makeHtmlWrapper(
        text
          .split(/\n\s*\n/)
          .map((para) => `<p>${para.trim().replace(/\n/g, '<br/>')}</p>`)
          .join('')
      );
      return res.json({ format: 'pdf', html, meta: { name: originalname, info: data.info } });
    }

    if (
      mimetype ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      ext === 'docx'
    ) {
      const result = await mammoth.convertToHtml({ buffer });
      const html = makeHtmlWrapper(result.value);
      return res.json({ format: 'docx', html, meta: { name: originalname, warnings: result.messages } });
    }

    return res.status(415).json({ error: 'Unsupported file type' });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to parse file', details: err.message });
  }
});

export default router;
