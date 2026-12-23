export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Método no permitido" }),
    };
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID;

  if (!apiKey || !voiceId) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Falta ELEVENLABS_API_KEY o ELEVENLABS_VOICE_ID en Netlify.",
      }),
    };
  }

  try {
    const { text = "" } = JSON.parse(event.body || "{}");
    const cleanText = String(text)
      .replace(/\[\[.*?\]\]/g, "")
      .replace(/[*#_`]/g, "")
      .trim()
      .slice(0, 1200);

    if (!cleanText) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Texto vacío" }),
      };
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.8,
            style: 0.15,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: `Error ElevenLabs: ${errText}` }),
      };
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64Audio = Buffer.from(arrayBuffer).toString("base64");

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mimeType: "audio/mpeg",
        audioBase64: base64Audio,
      }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || "Error interno en TTS" }),
    };
  }
}
