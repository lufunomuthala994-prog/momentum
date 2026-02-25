export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { text, mode } = req.body || {};
  if (!text || !text.trim()) return res.status(400).json({ error: 'No text provided' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API key not configured. Set GEMINI_API_KEY in Vercel env vars.' });

  // Safely escape user text for the prompt
  const safeText = text.replace(/"/g, '\\"').replace(/\n/g, ' ');

  const prompt = mode === 'voice'
    ? `You are a task extraction assistant. The user spoke a voice note. Your job:
1. Understand their intent even if speech is messy or casual.
2. If they mention a single activity with well-known steps (like "bake bread", "plan a party", "launch a website"), expand it into a practical step-by-step task list.
3. Each task: short imperative action item, 2-8 words max.
4. Return 1-15 tasks depending on complexity.

Return ONLY a JSON array of strings. No explanation, no markdown, no code fences.
Example: ["Preheat oven to 350F","Mix flour and salt","Knead dough 10 minutes","Let dough rise 1 hour","Shape into loaf","Bake 30 minutes"]

Voice note: "${safeText}"`

    : `You are a task extraction assistant. The user described a project. Your job:
1. Break it into clear, actionable tasks.
2. If high-level, create concrete steps.
3. Each task: short imperative action item, 2-10 words.
4. Maintain logical order. Return 1-20 tasks.

Return ONLY a JSON array of strings. No explanation, no markdown, no code fences.

Description: "${safeText}"`;

  // Try multiple Gemini models in order
  const models = [
    'gemini-1.5-flash-latest',
    'gemini-1.5-flash',
    'gemini-2.0-flash',
  ];

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 1000,
          },
        }),
      });

      if (!response.ok) continue; // Try next model

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

      if (!content) continue; // Try next model

      const tasks = extractTasks(content);
      if (tasks.length > 0) {
        return res.status(200).json({ tasks });
      }
    } catch (e) {
      continue; // Try next model
    }
  }

  return res.status(500).json({ error: 'All models failed', details: 'Could not generate tasks from any Gemini model.' });
}

function extractTasks(content) {
  if (!content) return [];
  // Strip markdown code fences if present
  let cleaned = content
    .replace(/^```(?:json)?\s*/gi, '')
    .replace(/\s*```\s*$/gi, '')
    .trim();

  try {
    const tasks = JSON.parse(cleaned);
    if (!Array.isArray(tasks)) throw new Error('Not an array');
    return tasks.filter(t => typeof t === 'string' && t.trim().length > 0).map(t => t.trim());
  } catch (e) {
    // Try to find a JSON array in the content
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const tasks = JSON.parse(match[0]);
        if (Array.isArray(tasks)) {
          return tasks.filter(t => typeof t === 'string' && t.trim().length > 0).map(t => t.trim());
        }
      } catch (e2) {}
    }
    // Final fallback: extract lines
    return cleaned
      .split('\n')
      .map(l => l.replace(/^[\s\-•*\d.)\]"]+/, '').replace(/[",\]]+$/, '').trim())
      .filter(l => l.length > 2 && l.length < 200);
  }
}