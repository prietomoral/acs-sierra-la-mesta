import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI();

export async function POST(request) {
  try {
    const formData = await request.formData();
    const archivo = formData.get("pdf");

    if (!archivo) {
      return NextResponse.json(
        { error: "No se ha recibido ningún archivo PDF." },
        { status: 400 }
      );
    }

    console.log(`📄 [leer-pdf] Procesando archivo: ${archivo.name}`);

    const arrayBuffer = await archivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Pdf = buffer.toString("base64");

    // 1. Lectura nativa multimodal con Google Gemini (extrae texto, tablas e incluso PDFs escaneados)
    const modelosLectura = [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
    ];

    for (const modelo of modelosLectura) {
      try {
        const response = await ai.models.generateContent({
          model: modelo,
          contents: [
            {
              inlineData: {
                data: base64Pdf,
                mimeType: "application/pdf",
              },
            },
            "Extrae TODO el texto y contenido pedagógico de este documento PDF de forma fiel, ordenada y completa en español, sin resumir ni omitir ejercicios, criterios o tablas. Devuelve únicamente el texto extraído.",
          ],
        });

        const textoExtraido = (response.text || "").trim();
        if (textoExtraido.length > 20) {
          console.log(`✅ [leer-pdf] PDF extraído con Google: ${modelo} (${archivo.name})`);
          return NextResponse.json({
            nombreArchivo: archivo.name,
            paginas: 1,
            texto: textoExtraido.slice(0, 18000),
          });
        }
      } catch (err) {
        console.warn(`⚠️ [leer-pdf] Saltando ${modelo} al leer PDF (${err.message})`);
      }
    }

    // 2. Respaldo local con la API v2 de pdf-parse si los modelos de Google están saturados
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    const resultado = await parser.getText();
    await parser.destroy();

    const textoLimpio = (resultado.text || "")
      .replace(/\r/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!textoLimpio) {
      return NextResponse.json(
        {
          error:
            "No se pudo extraer texto del PDF. Puedes copiar y pegar el contenido manualmente en el cuadro.",
        },
        { status: 422 }
      );
    }

    console.log(`✅ [leer-pdf] PDF extraído localmente con pdf-parse (${archivo.name})`);

    return NextResponse.json({
      nombreArchivo: archivo.name,
      paginas: resultado.total || 1,
      texto: textoLimpio.slice(0, 18000),
    });
  } catch (error) {
    console.error("❌ [leer-pdf] Error leyendo PDF:", error);
    return NextResponse.json(
      { error: "No se pudo procesar el PDF: " + error.message },
      { status: 500 }
    );
  }
}