import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

export const maxDuration = 60;

const REGLAS_SISTEMA_IESO = `
Eres el Co-Piloto Pedagógico Oficial de Adaptaciones Curriculares del IESO Sierra La Mesta (Extremadura, España), curso académico 2026/2027.
Reglas inviolables:
1. IDIOMA: Español de España (Castellano) técnico-pedagógico conforme a los Decretos 107/2022 y 110/2022 de Extremadura.
2. PRIVACIDAD (LOPD/RGPD): Prohibido incluir nombres propios o datos identificativos del alumnado. Usa siempre "el alumnado", "el/la estudiante" o "el alumno/a".
3. ESCALA DE CALIFICACIÓN (0 a 4): Uso exclusivo de 0 a 4 (0-1: IN, 2: SU/BI, 3: NT, 4: SB). Nunca uses escala de 0 a 10.
4. EVALUACIÓN INCLUSIVA: Prohibido penalizar actitud, conducta o errores derivados de las NEAE.
5. FORMATO LIMPIO: Responde directamente en Markdown nativo. PROHIBIDO envolver la respuesta en bloques de código (\`\`\`markdown o \`\`\`) y PROHIBIDO dibujar cajas o marcos ASCII (+---+ o | ... |). Para plantillas o ejemplos usa citas (>) o tablas Markdown. Sin saludos ni preguntas finales.
6. REGLA DE ORO PARA TABLAS MARKDOWN:
   - Prohibido usar HTML (<br>, <p>, <b>, <table>, <tr>, <td>, rowspan, colspan).
   - PROHIBIDO meter saltos de línea (Enter) ni listas con viñetas (• o -) dentro de una celda de tabla. Cada fila de una tabla Markdown debe ocupar UNA SOLA LÍNEA de texto continuo, separando elementos con punto y seguido (". ") o punto y coma ("; ").
   - Todas las filas deben tener exactamente el mismo número de columnas delimitadas por "|" y ninguna celda puede quedar vacía.
`;

function obtenerApiKeys(envMultiple, envUnica) {
  const raw = process.env[envMultiple] || process.env[envUnica] || "";
  return raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

function resumirTexto(texto, maxChars) {
  if (!texto) return "";
  const limpio = texto.replace(/\n{3,}/g, "\n\n").trim();
  return limpio.length <= maxChars ? limpio : limpio.slice(0, maxChars) + "\n[...]";
}

async function intentarConGoogle(prompt, fase) {
  const apiKeys = obtenerApiKeys("GEMINI_API_KEYS", "GEMINI_API_KEY");
  if (apiKeys.length === 0) {
    console.warn("⚠️ No se encontraron claves en GEMINI_API_KEYS ni GEMINI_API_KEY.");
    return null;
  }

  const modelosGoogle = [
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemma-4-31b-it",
  ];

  for (const modelo of modelosGoogle) {
    for (let i = 0; i < apiKeys.length; i++) {
      const apiKey = apiKeys[i];
      try {
        const ai = new GoogleGenAI({ apiKey });
        const esGemma = modelo.startsWith("gemma");
        const esLite = modelo.includes("lite");

        const config = {
          temperature: 0.5,
          ...(esGemma || esLite ? {} : { thinkingConfig: { thinkingBudget: 0 } }),
        };

        const promesa = ai.models.generateContent({
          model: modelo,
          contents: `${REGLAS_SISTEMA_IESO}\n\n${prompt}`,
          config,
        });

        const limiteMs = esGemma ? 10000 : 18000;
        const timeout = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Timeout")), limiteMs)
        );

        const response = await Promise.race([promesa, timeout]);
        const texto = (response.text || "").trim();
        if (texto.length > 80) {
          console.log(
            `✅ [generar-fase | Fase ${fase}] Generado con Google: ${modelo} (Key #${i + 1})`
          );
          return { contenido: texto, _modeloUsado: `${modelo} (key-${i + 1})` };
        }
      } catch (err) {
        const msg = err.message || "";
        console.warn(
          `⚠️ [generar-fase | Fase ${fase}] Saltando ${modelo} con Key #${i + 1} (${msg})`
        );

        if (
          msg.includes("503") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("404") ||
          msg.includes("NOT_FOUND") ||
          msg.includes("Timeout")
        ) {
          break;
        }
      }
    }
  }

  return null;
}

async function generarConGroq(prompt, fase) {
  const apiKeys = obtenerApiKeys("GROQ_API_KEYS", "GROQ_API_KEY");
  if (apiKeys.length === 0) {
    throw new Error("Todos los modelos de Google están ocupados y no hay GROQ_API_KEYS.");
  }

  const preferencias = [
    "llama-3.3-70b",
    "llama-4-scout",
    "llama-3.1-70b",
    "gpt-oss-120b",
    "llama-3.1-8b",
    "gpt-oss-20b",
  ];

  let ultimoError = "";

  for (let i = 0; i < apiKeys.length; i++) {
    const apiKey = apiKeys[i];

    try {
      const resModelos = await fetch("[https://api.groq.com/openai/v1/models](https://api.groq.com/openai/v1/models)", {
        headers: { Authorization: `Bearer ${apiKey}` },
      });

      if (!resModelos.ok) {
        ultimoError = `Error consultando modelos de Groq con Key #${i + 1} (${resModelos.status})`;
        console.warn(`⚠️ [generar-fase | Fase ${fase}] ${ultimoError}`);
        continue;
      }

      const listaData = await resModelos.json();
      const idsDisponibles = (listaData.data || []).map((m) => m.id);

      const candidatosTexto = idsDisponibles.filter((id) => {
        const lower = id.toLowerCase();
        const esModeloChatValido =
          lower.includes("llama") ||
          lower.includes("gpt-oss") ||
          lower.includes("mixtral") ||
          lower.includes("gemma");

        const esExcluido =
          lower.includes("whisper") ||
          lower.includes("guard") ||
          lower.includes("tts") ||
          lower.includes("prompt") ||
          lower.includes("orpheus") ||
          lower.includes("audio") ||
          lower.includes("vision");

        return esModeloChatValido && !esExcluido;
      });

      const ordenados = [...candidatosTexto].sort((a, b) => {
        const idxA = preferencias.findIndex((p) => a.toLowerCase().includes(p));
        const idxB = preferencias.findIndex((p) => b.toLowerCase().includes(p));
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      });

      for (const modeloElegido of ordenados.slice(0, 5)) {
        try {
          const res = await fetch("[https://api.groq.com/openai/v1/chat/completions](https://api.groq.com/openai/v1/chat/completions)", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: modeloElegido,
              temperature: 0.5,
              max_tokens: 3400,
              messages: [
                { role: "system", content: REGLAS_SISTEMA_IESO },
                { role: "user", content: prompt },
              ],
            }),
          });

          if (res.ok) {
            const data = await res.json();
            const texto = (data.choices?.[0]?.message?.content || "").trim();
            if (texto.length > 80) {
              console.log(
                `✅ [generar-fase | Fase ${fase}] Generado con Groq: ${modeloElegido} (Key #${i + 1})`
              );
              return {
                contenido: texto,
                _modeloUsado: `groq/${modeloElegido} (key-${i + 1})`,
              };
            }
          }

          ultimoError = `Groq Key #${i + 1} (${res.status}): ${await res.text()}`;
          console.warn(
            `⚠️ [generar-fase | Fase ${fase}] Saltando Groq ${modeloElegido} con Key #${i + 1}: ${ultimoError}`
          );

          if (res.status === 401 || res.status === 429) {
            break;
          }
        } catch (err) {
          ultimoError = err.message;
          console.warn(
            `⚠️ [generar-fase | Fase ${fase}] Error en Groq ${modeloElegido} con Key #${i + 1}: ${err.message}`
          );
        }
      }
    } catch (err) {
      ultimoError = err.message;
      console.warn(`⚠️ [generar-fase | Fase ${fase}] Error general con Groq Key #${i + 1}: ${err.message}`);
    }
  }

  throw new Error(ultimoError || "No se pudo generar la respuesta en este momento.");
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      fase,
      modo,
      tipoSalidaPdf,
      datosBase,
      textoPdf,
      instruccionAjuste,
      fasesPrevias,
    } = body;

    console.log(
      `🚀 [generar-fase] Solicitando Fase ${fase} | Modo: ${modo} (${
        modo === "pdf" ? tipoSalidaPdf || "acs" : "desde-cero"
      }) | Materia: ${datosBase?.asignatura}`
    );

    const esMaterialPdf = modo === "pdf" && tipoSalidaPdf === "material";

    const incluirPdf =
      modo === "pdf" &&
      textoPdf &&
      (esMaterialPdf ? fase === 1 || fase === 3 || fase === 5 : fase === 1 || fase === 3);

    const limiteCharsPdf = fase === 5 ? 4000 : 4500;

    const contextoBase = `
DATOS REGISTRADOS (NO CAMBIAR NI VOLVER A PEDIR):
- Centro: IESO Sierra La Mesta | Curso Académico: 2026/2027
- Materia: ${datosBase.asignatura} | Curso: ${datosBase.curso} | Nivel adaptado: ${datosBase.nivelAdaptado}
- Modo: ${
      esMaterialPdf
        ? "RECTIFICACIÓN Y ADAPTACIÓN DE EXAMEN / TAREA PDF EN 5 FASES"
        : modo === "pdf"
        ? "PROGRAMACIÓN ACS + TAREA FINAL DESDE PDF"
        : "PROGRAMACIÓN ACS + TAREA FINAL DESDE CERO"
    }
- Metodologías DUA seleccionadas: ${(datosBase.metodologias || []).join("; ") || "Estándar DUA"}
- Medidas de apoyo seleccionadas: ${(datosBase.medidasApoyo || []).join("; ") || "Apoyo ordinario y PT/Orientación"}
- Observaciones e indicaciones del docente: ${datosBase.observaciones || "Ninguna"}
${incluirPdf ? `\nTEXTO ÍNTEGRO DEL PDF ADJUNTO A RECTIFICAR Y ADAPTAR:\n"""\n${resumirTexto(textoPdf, limiteCharsPdf)}\n"""\n` : ""}
${instruccionAjuste ? `\nAJUSTE SOLICITADO POR EL DOCENTE:\n"${instruccionAjuste}"\n` : ""}
`;

    // =========================================================================
    // FASE 5 UNIFICADA: COMPILA ÍNTEGRAMENTE FASES 1-4 + GENERA TAREA FINAL DUA
    // =========================================================================
    if (fase === 5) {
      const promptTareaFinal = `
${contextoBase}
RESUMEN DE LO APROBADO EN FASES ANTERIORES:
- Fase 1 (Saberes/Criterios/Auditoría): ${resumirTexto(fasesPrevias?.fase1, 1200)}
- Fase 2 (Evaluación Escala 0-4): ${resumirTexto(fasesPrevias?.fase2, 1200)}
- Fase 3 (Situaciones/Ejercicios DUA): ${resumirTexto(fasesPrevias?.fase3, 1800)}
- Fase 4 (Apoyos PT/AL y Canvas): ${resumirTexto(fasesPrevias?.fase4, 1200)}

TAREA OBLIGATORIA (PARTE FINAL DEL DOCUMENTO - TAREA FINAL DE AULA):
Redacta ahora exclusivamente la **SECCIÓN FINAL: TAREA FINAL ADAPTADA PARA EL ALUMNADO (LISTA PARA APLICAR EN EL AULA)** aplicando TODAS las metodologías DUA, medidas de apoyo y observaciones seleccionadas por el docente.
REGLA DE FORMATO: NO uses bloques de código (\`\`\`) ni recuadros ASCII (+---+). Usa Markdown normal (encabezados ###, listas con viñetas, citas > para plantillas/modelos y tablas Markdown limpias):

## FASE 5: TAREA FINAL ADAPTADA PARA EL ALUMNADO (LISTA PARA APLICAR EN EL AULA)
- **Título y reto funcional** en lenguaje claro y lectura fácil.
- **Instrucciones paso a paso** (1.º, 2.º, 3.º...) con palabras clave en **negrita** y sin advertencias punitivas.
- **Ejemplo guía resuelto** al inicio de cada bloque o actividad.
- **Actividades / ejercicios completos listos para responder** ${
        esMaterialPdf
          ? "(incluyendo TODOS los ejercicios del PDF original ya rectificados con opciones cerradas, tablas con primera fila modelo, glosarios y apoyos visuales)"
          : "(con apoyos visuales, esquemas guiados o plantillas manipulativas listas para completar usando citas > o listas)"
      }.
- **Rúbrica de valoración de la Tarea Final en escala oficial de 0 a 4** en **Tabla Markdown de 5 columnas** (\`| Aspecto Evaluado | 0 - 1 (IN) | 2 (SU/BI) | 3 (NT) | 4 (SB) |\`, una fila de una sola línea por aspecto, sin saltos de línea dentro de las celdas) explicitando la no penalización por NEAE.
`;

      let contenidoTareaFinal = "";
      let modeloUsado = "";

      const resGoogle = await intentarConGoogle(promptTareaFinal, fase);
      if (resGoogle) {
        contenidoTareaFinal = resGoogle.contenido;
        modeloUsado = resGoogle._modeloUsado;
      } else {
        const resGroq = await generarConGroq(promptTareaFinal, fase);
        contenidoTareaFinal = resGroq.contenido;
        modeloUsado = resGroq._modeloUsado;
      }

      const documentoCompleto = `
# DOCUMENTO INTEGRAL DE ADAPTACIÓN CURRICULAR Y TAREA FINAL DUA
**Centro Educativo:** IESO Sierra La Mesta | **Curso Académico:** 2026/2027

## DATOS DE IDENTIFICACIÓN
- **Materia / Asignatura:** ${datosBase.asignatura}
- **Curso de matriculación:** ${datosBase.curso}
- **Nivel de adaptación curricular (NCC):** ${datosBase.nivelAdaptado}
- **Metodologías y pautas DUA priorizadas:** ${(datosBase.metodologias || []).join("; ") || "Estándar DUA"}
- **Medidas de apoyo y coordinación:** ${(datosBase.medidasApoyo || []).join("; ") || "Apoyo ordinario y PT/Orientación"}
${datosBase.observaciones ? `- **Indicaciones específicas del docente:** ${datosBase.observaciones}` : ""}

---

## FASE 1: SABERES BÁSICOS, CRITERIOS Y COMPETENCIAS ADAPTADAS
${(fasesPrevias?.fase1 || "").trim()}

---

## FASE 2: EVALUACIÓN, INSTRUMENTOS Y CALIFICACIÓN (ESCALA 0-4)
${(fasesPrevias?.fase2 || "").trim()}

---

## FASE 3: SITUACIONES DE APRENDIZAJE, EJERCICIOS Y METODOLOGÍA DUA
${(fasesPrevias?.fase3 || "").trim()}

---

## FASE 4: MEDIDAS DE ATENCIÓN A LA DIVERSIDAD, REFUERZO Y CANVAS DUA
${(fasesPrevias?.fase4 || "").trim()}

---

${contenidoTareaFinal.trim()}
`.trim();

      return NextResponse.json({
        contenido: documentoCompleto,
        _modeloUsado: modeloUsado,
      });
    }

    let promptFase = "";

    // =========================================================================
    // RUTA A: RECTIFICACIÓN Y ADAPTACIÓN DE EXAMEN / FICHA PDF (FASES 1 A 4)
    // =========================================================================
    if (esMaterialPdf) {
      if (fase === 1) {
        promptFase = `
${contextoBase}
TAREA: Genera la **FASE 1: Análisis Curricular y Rectificaciones Previas del Documento Adjunto**:
1. **Ficha Técnica** (Materia, Curso de matriculación, Nivel de adaptación curricular).
2. **Auditoría y Rectificación de Barreras del Documento Original**:
  - Identifica y corrige advertencias punitivas (ej. penalización por ortografía o presentación), puntuaciones sobre 10 (que pasan a escala **0 a 4**) y enunciados complejos.
3. **Saberes Básicos y Criterios de Evaluación graduados** asociados a cada bloque o ejercicio del documento adjunto.
4. **Plan de Transformación ejercicio por ejercicio**: resume en lista numerada qué adaptación DUA concreta se aplicará a cada pregunta o actividad del PDF según las indicaciones seleccionadas.
`;
      } else if (fase === 2) {
        promptFase = `
${contextoBase}
RESUMEN FASE 1:
${resumirTexto(fasesPrevias?.fase1, 2400)}

TAREA: Genera la **FASE 2: Criterios de Calificación (Escala 0 a 4) y Evaluación Inclusiva**:
1. **Conversión a la Escala Oficial de 0 a 4**: sustituye las puntuaciones originales sobre 10 por una **Tabla Markdown de 5 columnas** (\`| Bloque / Ejercicio | 0 - 1 (IN) | 2 (SU/BI) | 3 (NT) | 4 (SB) |\`, una única fila de una sola línea por bloque, sin saltos de línea ni celdas vacías).
2. **Instrumentos complementarios DUA** (posibilidad de respuesta oral, apoyo visual, lectura en voz alta del enunciado).
3. **Garantías de no penalización**: explicitación de que no se penalizarán errores ortográficos, de acentuación o expresivos derivados de las NEAE del alumnado.
`;
      } else if (fase === 3) {
        promptFase = `
${contextoBase}
RESUMEN FASES 1-2:
${resumirTexto(fasesPrevias?.fase1, 1500)}
${resumirTexto(fasesPrevias?.fase2, 1500)}

TAREA: Genera la **FASE 3: Borrador Completo de los Ejercicios Rectificados y Tarea Final DUA**:
Reescribe **TODOS los ejercicios/preguntas del documento PDF adjunto** aplicando las rectificaciones aprobadas y las opciones seleccionadas (usa bloques estructurados con encabezados y viñetas, NO tablas gigantes con listas dentro ni bloques de código \`\`\`):
- **Enunciados en Lectura Fácil**: frases cortas, pasos numerados (1.º, 2.º...) y palabras clave en **negrita**.
- **Ejemplo guía resuelto** al inicio de cada ejercicio.
- **Andamiaje y apoyos visuales**: glosario en textos de lectura, opciones cerradas para rodear/marcar en ortografía y acentuación, tablas sencillas de una línea por fila en gramática/verbos, cajas guía con citas (>) en sintaxis y aclaraciones de vocabulario en literatura.
`;
      } else if (fase === 4) {
        promptFase = `
${contextoBase}
RESUMEN FASES 1-3:
${resumirTexto(fasesPrevias?.fase1, 1100)}
${resumirTexto(fasesPrevias?.fase2, 1100)}
${resumirTexto(fasesPrevias?.fase3, 2400)}

TAREA: Genera la **FASE 4: Apoyos de Aula (PT/AL/Orientación) y Guía Rápida de Aplicación**:
1. **Medidas de acceso durante la realización de la tarea/prueba** (ubicación en el aula, lectura comprensiva previa de enunciados por parte del docente o PT, tiempo flexible, uso de apoyos visuales/manipulativos).
2. **Coordinación con PT / AL / Orientación** para el seguimiento de los aprendizajes evaluados.
3. **Tabla Resumen de Adaptaciones Aplicadas** en **Tabla Markdown de 4 columnas** (\`| Bloque / Ejercicio original | Barrera detectada | Apoyo DUA incorporado | Nivel de logro 0-4 |\`, una sola línea por fila, sin saltos de línea ni celdas vacías).
`;
      }
    } else {
      // =========================================================================
      // RUTA B: PROGRAMACIÓN ACS OFICIAL + TAREA FINAL DE AULA (FASES 1 A 4)
      // =========================================================================
      if (fase === 1) {
        promptFase = `
${contextoBase}
TAREA: Genera la **FASE 1: Saberes Básicos, Criterios y Competencias**:
1. **Ficha Técnica** (Materia, Curso, Nivel adaptado).
2. **Competencias Específicas adaptadas** ${modo === "pdf" ? "(partiendo del PDF adjunto)" : ""}.
3. **Saberes Básicos Reducidos y Criterios de Evaluación graduados**:
   - Presenta primero los **Saberes Básicos Reducidos** en lista clara.
   - Presenta a continuación los **Criterios de Evaluación Graduados** en una **Tabla Markdown horizontal de 5 columnas** con esta cabecera exacta:
     \`| Criterio de Evaluación | 0 - 1 (IN) | 2 (SU/BI) | 3 (NT) | 4 (SB) |\`
   - **OBLIGATORIO**: Escribe **una única fila de una sola línea por cada criterio de evaluación** (no repitas el mismo criterio en filas distintas, no metas saltos de línea dentro de una celda y no dejes celdas vacías).
4. **Contribución a las Competencias Clave** (Decretos 107/2022 y 110/2022 de Extremadura).
5. **Criterio pedagógico aplicado**.
`;
      } else if (fase === 2) {
        promptFase = `
${contextoBase}
RESUMEN FASE 1:
${resumirTexto(fasesPrevias?.fase1, 2500)}

TAREA: Genera la **FASE 2: Evaluación, Instrumentos y Calificación**:
1. **Procedimientos e instrumentos de evaluación DUA** (Inicial, Continua y Final).
2. **Criterios de calificación y reparto de ponderaciones en escala oficial 0 a 4** (0-1: IN, 2: SU/BI, 3: NT, 4: SB) con una **Tabla Markdown de 3 columnas** (\`| Nivel (0-4) | Calificación | Descripción General del Logro |\`, una sola línea por fila, sin saltos de línea ni celdas vacías).
3. **Garantías de evaluación inclusiva** (no penalización por actitud, conducta ni errores derivados de NEAE).
`;
      } else if (fase === 3) {
        promptFase = `
${contextoBase}
RESUMEN FASES 1-2:
${resumirTexto(fasesPrevias?.fase1, 1800)}
${resumirTexto(fasesPrevias?.fase2, 1800)}

TAREA: Genera la **FASE 3: Situaciones de Aprendizaje, Metodología DUA y Borrador de Tarea Final**:
1. **Situaciones de Aprendizaje contextualizadas** ${modo === "pdf" ? "(adaptando las actividades del PDF)" : ""}:
   - **IMPORTANTE DE FORMATO**: NO uses tablas con muchas columnas ni metas listas dentro de una tabla. Desarrolla cada Situación de Aprendizaje con su propio subencabezado (\`### Situación de Aprendizaje 1: [Título]\`) y sus puntos en **lista de viñetas clara** (**Objetivo adaptado**, **Contenidos clave**, **Secuencia de actividades paso a paso**, **Duración** y **Apoyos DUA y recursos**).
2. **Pautas DUA aplicadas**:
   - Presenta una **Tabla Markdown limpia de 3 columnas** (\`| Principio DUA | Acción concreta en el aula | Recurso o estrategia de apoyo |\`) donde **cada fila ocupe una única línea** (si hay varias acciones para un principio, ponlas en filas independientes repitiendo el Principio DUA, o sepáralas con punto y seguido en una sola línea, NUNCA con saltos de línea).
3. **Propuesta de Tarea Final práctica para el aula** en bloques con viñetas (reto, pasos numerados, ejemplo guía y apoyos visuales/manipulativos).
`;
      } else if (fase === 4) {
        promptFase = `
${contextoBase}
RESUMEN FASES 1-3:
${resumirTexto(fasesPrevias?.fase1, 1400)}
${resumirTexto(fasesPrevias?.fase2, 1400)}
${resumirTexto(fasesPrevias?.fase3, 1800)}

TAREA: Genera la **FASE 4: Medidas de Atención a la Diversidad, Refuerzo y Canvas DUA**:
1. **Medidas de apoyo, refuerzo y coordinación** con PT, AL y Orientación.
2. **Programas de refuerzo y recuperación** de saberes no adquiridos.
3. **Anexo: Canvas de Situación de Aprendizaje Adaptada** en **Tabla Markdown de 2 columnas** (\`| Elemento del Canvas DUA | Concreción Adaptada |\`, una sola línea por fila sin saltos de línea ni celdas vacías, cubriendo: Título, Reto/Producto final, Saberes y Criterios, Secuencia DUA, Agrupamientos/Recursos y Evaluación en escala 0-4).
`;
      }
    }

    const resGoogle = await intentarConGoogle(promptFase, fase);
    if (resGoogle) {
      return NextResponse.json(resGoogle);
    }

    const resGroq = await generarConGroq(promptFase, fase);
    return NextResponse.json(resGroq);
  } catch (error) {
    console.error("Error en generar-fase:", error);
    return NextResponse.json(
      { error: error.message || "Error al generar la fase solicitada." },
      { status: 500 }
    );
  }
}