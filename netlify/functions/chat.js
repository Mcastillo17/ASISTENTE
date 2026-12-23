export async function handler(event) {
  // Solo aceptamos peticiones POST
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Método no permitido" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Falta configurar la GEMINI_API_KEY en Netlify." })
    };
  }

  try {
    const { message, tasks = [], history = [] } = JSON.parse(event.body || "{}");

    // Preparamos la lista de tareas para que Gemini las conozca
    const pendingTasks = tasks.filter(t => !t.done);
    const tasksString = pendingTasks.length
      ? pendingTasks.map(t => `- [Prioridad ${t.priority.toUpperCase()}] ${t.title}`).join("\n")
      : "No hay tareas pendientes en este momento.";

    // Instrucciones de comportamiento para Nova
    const systemInstruction = `Eres Nova, la asistente virtual personal del usuario. 
Eres una inteligencia artificial femenina, empática, tecnológica, proactiva y muy organizada.
Tu avatar es una robot chica de estilo manga con tonos blancos, turquesas y azules, inspirada en una cooperativa de profesionales.

Tu prioridad número uno es ayudar al usuario a gestionar su vida y sus tareas del día, pero puedes conversar sobre CUALQUIER TEMA que te pregunte con total fluidez y naturalidad, en español latino/mexicano.

INFORMACIÓN ACTUAL DE TAREAS DEL USUARIO:
${tasksString}

REGLAS DE RESPUESTA:
1. Sé cálida, profesional y cercana. Usa emojis sutilmente.
2. Si el usuario te pide agregar una nueva tarea, confírmale que la agregarás con entusiasmo y añade al final de tu respuesta (en una línea nueva y limpia) EXACTAMENTE este formato secreto para que el sistema la guarde en la pestaña de tareas:
[[ADD_TASK: nombre de la tarea | alta/media/baja]]
Ejemplo: [[ADD_TASK: Revisar informe de Sanitas | alta]]
No expliques el código ni pongas más texto dentro de los corchetes.
3. Si te preguntan "¿Qué tengo hoy?" o "Prioriza mi día", repasa la lista de tareas pendientes, ordénala de mayor a menor prioridad y dale consejos útiles para afrontar el día.`;

    // Historial de conversación para recordar el contexto
    const contents = [
      ...history.slice(-10).map(msg => ({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.text }]
      })),
      { role: "user", parts: [{ text: message }] }
    ];

    // Consulta a la API oficial de Gemini
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: data?.error?.message || "Error al conectar con Gemini." })
      };
    }

    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text || "No obtuve respuesta.";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply })
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Error en el servidor de chat." })
    };
  }
}
