import { Router } from 'express';
import PDFDocument from 'pdfkit';
import { getOne } from '../db/database.js';
import { spaceService } from '../services/spaceService.js';
import { auditService } from '../services/auditService.js';

const router = Router();

function extractTextFromTiptap(contentStr: string): string {
  try {
    const doc = JSON.parse(contentStr);
    const texts: string[] = [];
    function traverse(node: any) {
      if (node.text) texts.push(node.text);
      if (node.content) node.content.forEach(traverse);
    }
    traverse(doc);
    return texts.join('\n');
  } catch {
    return contentStr;
  }
}

function buildHtmlForPdf(title: string, content: string): string {
  const text = extractTextFromTiptap(content);
  const paragraphs = text.split('\n').filter(l => l.trim());
  const bodyHtml = paragraphs.map(p => `<p>${p}</p>`).join('');
  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${title}</title>
<style>
  body { font-family: Helvetica, Arial, sans-serif; padding: 40px; color: #333; }
  h1 { font-size: 24px; color: #111; border-bottom: 1px solid #eee; padding-bottom: 8px; }
  p { font-size: 12px; line-height: 1.6; margin: 8px 0; }
</style>
</head>
<body>
<h1>${title}</h1>
${bodyHtml}
</body>
</html>`;
}

router.get('/:pageId', async (req, res) => {
  try {
    const { pageId } = req.params;
    const format = (req.query.format as string) || 'md';

    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const token = auth.split(' ')[1];
    const authService = (await import('../services/authService.js')).authService;
    const decoded = authService.verifyToken(token);
    const userId = decoded.id;

    const page = getOne(`
      SELECT p.*, s.name as space_name
      FROM pages p
      LEFT JOIN spaces s ON p.space_id = s.id
      WHERE p.id = ?
    `, [pageId]);

    if (!page) return res.status(404).json({ error: 'Page not found' });

    // Check access
    const hasAccess = await spaceService.requireSpaceAccess(userId, page.space_id);
    if (!hasAccess) return res.status(403).json({ error: 'Access denied' });

    if (format === 'md') {
      const text = extractTextFromTiptap(page.content);
      const md = `# ${page.title}\n\n*Space: ${page.space_name}*\n\n${text}`;
      auditService.log(userId, 'export', 'page', pageId, { format: 'md', title: page.title });
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${page.title}.md"`);
      return res.send(md);
    }

    if (format === 'pdf') {
      // Build HTML
      const html = buildHtmlForPdf(page.title, page.content);

      // Use pdfkit to generate PDF
      const doc = new PDFDocument({ margin: 40, size: 'A4' });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${page.title}.pdf"`);

      doc.pipe(res);

      // Title
      doc.fontSize(20).text(page.title, { align: 'left' });
      doc.moveDown(0.5);
      doc.fontSize(10).fillColor('#888').text(`Space: ${page.space_name}`, { align: 'left' });
      doc.moveDown(1);

      // Content
      doc.fillColor('#333');
      const text = extractTextFromTiptap(page.content);
      const paragraphs = text.split('\n').filter(l => l.trim());
      for (const p of paragraphs) {
        const lines = doc.fontSize(11).text(p, { align: 'left', width: doc.page.width - 80 });
        doc.moveDown(0.5);
      }

      doc.end();
      auditService.log(userId, 'export', 'page', pageId, { format: 'pdf', title: page.title });
      return;
    }

    return res.status(400).json({ error: 'Invalid format. Use md or pdf.' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
