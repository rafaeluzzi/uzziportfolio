import type { Handler } from '@netlify/functions';

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
      headers: { 'Content-Type': 'application/json' },
    };
  }

  try {
    const { input, mode, projectType } = JSON.parse(event.body || '{}');

    const prompt = `
You are an expert product manager and developer.
Given the following user input and project type, provide:
1. A one-sentence summary tailored to the specified project type.
2. A classification that matches the project type (e.g., mobile app, web app, SaaS, etc).
3. Three similar product inspiration options (as an array of strings), relevant to the project type.

User input: "${input}"
Mode: ${mode}
Project type: ${projectType}

Make sure your answers are specific to the project type: "${projectType}".

Respond as JSON:
{
  "summary": "...",
  "classification": "...",
  "inspirationOptions": ["...", "...", "..."]
}
`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await geminiRes.json();
    console.log('Full Gemini response:', JSON.stringify(data, null, 2));
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

    // Remove Markdown code block if present
    const cleanedText = text.replace(/```json|```/g, '').trim();

    let json;
    try {
      json = JSON.parse(typeof cleanedText === 'string' ? cleanedText : '{}');
    } catch {
      json = {
        summary: '',
        classification: '',
        inspirationOptions: [],
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify(json),
      headers: { 'Content-Type': 'application/json' },
    };
  } catch (error) {
    console.error('Gemini Inquiry error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error' }),
      headers: { 'Content-Type': 'application/json' },
    };
  }
};