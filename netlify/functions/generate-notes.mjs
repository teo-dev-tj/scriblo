const MAX_INPUT_CHARS = 30000;

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405 });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "The OPENROUTER_API_KEY environment variable is not configured in Netlify." },
      { status: 500 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Please send valid JSON." }, { status: 400 });
  }

  const sourceText = typeof body?.text === "string" ? body.text.trim() : "";
  if (!sourceText) {
    return Response.json({ error: "Paste some source text first." }, { status: 400 });
  }
  if (sourceText.length > MAX_INPUT_CHARS) {
    return Response.json({ error: `Text is too long. Maximum: ${MAX_INPUT_CHARS.toLocaleString()} characters.` }, { status: 413 });
  }

  const systemPrompt = `You are the Study Notes Maker agent. Turn the user's source text into clear, accurate, well-organized study notes for a student. Use ONLY information supported by the supplied text; do not invent facts. Preserve the source's terminology and important details. Explain difficult ideas simply without changing their meaning. Group related ideas into short sections. Return ONLY one valid JSON object, with no markdown fences and no commentary, using exactly this structure:
{
  "title": "short topic title",
  "sub": "one-line subtitle",
  "boxes": [
    { "h": "section heading", "c": "blue", "t": "First concise bullet\\nSecond concise bullet" }
  ],
  "qs": "optional review questions as plain text",
  "as": "optional answers, only if directly supported by the source",
  "free": "optional short introductory or concluding paragraph"
}
Use 3 to 10 boxes when the source has enough material; fewer when appropriate. Each box's t must contain one or more concise bullet lines separated by newline characters. Do not put bullet symbols at the start of lines. Use only these colors: blue, green, pink, orange, teal, purple, yellow. Keep the title and subtitle concise. If the source is very short, make a proportionately short set of notes. Do not add a quiz unless useful and supported.`;

  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "X-OpenRouter-Title": "Study Notes Maker"
      },
      body: JSON.stringify({
        model: "openrouter/free",
        temperature: 0.3,
        max_tokens: 5000,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: sourceText }
        ]
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = result?.error?.message || `OpenRouter returned ${upstream.status}.`;
      return Response.json({ error: message }, { status: 502 });
    }

    let content = result?.choices?.[0]?.message?.content;
    if (Array.isArray(content)) content = content.map(part => part?.text || "").join("");
    if (typeof content !== "string" || !content.trim()) {
      return Response.json({ error: "The selected free model returned an empty response. Please try again." }, { status: 502 });
    }

    const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let notes;
    try {
      notes = JSON.parse(cleaned);
    } catch {
      return Response.json({ error: "The free model did not return valid JSON. Please try again." }, { status: 502 });
    }

    if (!notes || typeof notes !== "object" || !Array.isArray(notes.boxes)) {
      return Response.json({ error: "The model's JSON did not match the notes format. Please try again." }, { status: 502 });
    }

    return Response.json({ notes });
  } catch (error) {
    return Response.json({ error: "Could not reach OpenRouter. Check your connection and try again." }, { status: 502 });
  }
};
