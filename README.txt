STUDY NOTES MAKER — AI EDITION

DEPLOYMENT
1. Upload/deploy the contents of this folder to your Netlify site. Keep index.html at the site root and keep netlify/functions/generate-notes.mjs at this exact path.
2. In Netlify, open Site configuration / Environment variables and add: OPENROUTER_API_KEY
3. Set its value to your OpenRouter API key. Do not put the key in index.html.
4. Redeploy the site so the function receives the environment variable.

The AI Study Notes button posts your pasted text to /.netlify/functions/generate-notes. The Netlify Function calls OpenRouter with model slug openrouter/free, parses the returned JSON, and sends the notes structure back to the page.

The generated JSON format is { title, sub, boxes: [{ h, c, t }], qs, as, free }. Existing page contents are replaced after successful generation. Your current design is not cleared if generation fails.
