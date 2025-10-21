import { Router } from 'express';
import OpenAI from 'openai';

const router = Router();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

router.post('/', async (req, res) => {
  try {
    const { html, jobDescription, mode } = req.body as {
      html: string;
      jobDescription: string;
      mode?: 'suggest' | 'apply';
    };
    if (!html || !jobDescription) {
      return res.status(400).json({ error: 'html and jobDescription are required' });
    }

    const system = `You are an expert resume writer. You receive an HTML fragment for a resume where the layout must remain visually identical. Return a JSON with two fields: suggestions (array of {selector, currentText, proposedText, rationale}) and appliedHtml (string) if mode is 'apply'.
- Maintain structure, tags, and classes. Modify only innerText or list items.
- Preserve bullet styles and section order unless specified.
- Use concise, ATS-friendly phrasing with strong action verbs.
- Add missing but reasonable details only as placeholders like [Add metric here].`;

    const user = `Job Description:\n\n${jobDescription}\n\nResume HTML:\n\n${html}`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
    });

    const content = response.choices[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(content);

    if (mode === 'apply' && parsed.appliedHtml) {
      return res.json({ suggestions: parsed.suggestions ?? [], html: parsed.appliedHtml });
    }
    return res.json({ suggestions: parsed.suggestions ?? [] });
  } catch (err: any) {
    console.error(err);
    const status = err.status ?? 500;
    res.status(status).json({ error: 'Optimization failed', details: err.message });
  }
});

export default router;
