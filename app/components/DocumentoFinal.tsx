"use client";

import React, { useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { limpiarHtmlEnMarkdown } from "./PantallaFase";

interface DocumentoFinalProps {
  contenidoFinal: string;
  onActualizarFinal: (nuevoTexto: string) => void;
  onVolverFase4: () => void;
  onNuevaAdaptacion: () => void;
}

function obtenerTextoNodo(children: React.ReactNode): string {
  if (typeof children === "string") return children;
  if (typeof children === "number") return String(children);
  if (Array.isArray(children)) return children.map(obtenerTextoNodo).join("");
  if (React.isValidElement(children) && children.props) {
    return obtenerTextoNodo((children.props as { children?: React.ReactNode }).children);
  }
  return "";
}

const ESTILOS_FASE: Record<
  string,
  { contenedor: string; badge: string; titulo: string; subtitulo: string }
> = {
  "1": {
    contenedor: "bg-emerald-50/90 border-emerald-700 text-emerald-950",
    badge: "bg-emerald-800 text-white",
    titulo: "text-emerald-950",
    subtitulo: "Marco Curricular, Saberes y Criterios",
  },
  "2": {
    contenedor: "bg-teal-50/90 border-teal-700 text-teal-950",
    badge: "bg-teal-800 text-white",
    titulo: "text-teal-950",
    subtitulo: "Procedimientos de Evaluación y Escala Oficial 0-4",
  },
  "3": {
    contenedor: "bg-sky-50/90 border-sky-700 text-sky-950",
    badge: "bg-sky-800 text-white",
    titulo: "text-sky-950",
    subtitulo: "Metodología DUA, Situaciones y Andamiaje",
  },
  "4": {
    contenedor: "bg-indigo-50/90 border-indigo-700 text-indigo-950",
    badge: "bg-indigo-800 text-white",
    titulo: "text-indigo-950",
    subtitulo: "Medidas de Apoyo, Coordinación PT/AL y Canvas",
  },
  "5": {
    contenedor: "bg-amber-50/95 border-amber-600 text-amber-950",
    badge: "bg-amber-600 text-white",
    titulo: "text-amber-950",
    subtitulo: "Material Listo para Aplicar en el Aula",
  },
};

export default function DocumentoFinal({
  contenidoFinal,
  onActualizarFinal,
  onVolverFase4,
  onNuevaAdaptacion,
}: DocumentoFinalProps) {
  const [editandoVisual, setEditandoVisual] = useState(false);
  const [copiadoDrive, setCopiadoDrive] = useState(false);
  const docRef = useRef<HTMLElement>(null);

  const fechaActual = new Date().toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const alternarEdicionVisual = () => {
    if (editandoVisual && docRef.current) {
      onActualizarFinal(docRef.current.innerText);
    }
    setEditandoVisual(!editandoVisual);
  };

  const copiarParaGoogleDrive = async () => {
    if (!docRef.current) return;

    try {
      const htmlBlob = new Blob([docRef.current.innerHTML], { type: "text/html" });
      const textBlob = new Blob([docRef.current.innerText], { type: "text/plain" });
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": htmlBlob,
          "text/plain": textBlob,
        }),
      ]);
      setCopiadoDrive(true);
      setTimeout(() => setCopiadoDrive(false), 3500);
    } catch {
      await navigator.clipboard.writeText(docRef.current.innerText);
      setCopiadoDrive(true);
      setTimeout(() => setCopiadoDrive(false), 3500);
    }
  };

  return (
    <div className="space-y-5">
      {/* Barra de acciones de exportación */}
      <div className="no-print bg-emerald-900 text-white rounded-2xl p-4 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">
            Documento Final Integral Compilado (Fases 1 a 5)
          </h2>
          <p className="text-xs text-emerald-200">
            Incluye todas las fases diferenciadas visualmente y la Tarea Final DUA lista para Google Docs o PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={alternarEdicionVisual}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition ${
              editandoVisual
                ? "bg-emerald-500 text-slate-950 font-bold"
                : "bg-emerald-800 hover:bg-emerald-700 border border-emerald-600"
            }`}
          >
            {editandoVisual ? "✅ Guardar cambios" : "✏️ Editar texto"}
          </button>

          <button
            type="button"
            onClick={copiarParaGoogleDrive}
            className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs font-bold shadow cursor-pointer"
          >
            {copiadoDrive
              ? "✓ ¡Copiado! Pégalo en Google Docs"
              : "📋 Copiar para Google Drive / Docs"}
          </button>

          <button
            type="button"
            onClick={() => {
              if (editandoVisual && docRef.current) {
                onActualizarFinal(docRef.current.innerText);
                setEditandoVisual(false);
              }
              setTimeout(() => window.print(), 100);
            }}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-emerald-950 rounded-xl text-xs font-bold shadow cursor-pointer"
          >
            🖨️ Imprimir / Guardar PDF
          </button>
        </div>
      </div>

      {/* Documento oficial imprimible */}
      <div className="print-only-doc bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-12">
        {editandoVisual && (
          <div className="no-print mb-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-3.5 py-2 rounded-lg">
            Haz clic directamente sobre cualquier texto o celda de tabla de la hoja para
            editarlo antes de imprimir o copiar a Google Docs.
          </div>
        )}

        <article
          id="documento-final-acs"
          ref={docRef}
          contentEditable={editandoVisual}
          suppressContentEditableWarning={true}
          className={`documento-pedagogico max-w-none rounded-xl transition ${
            editandoVisual
              ? "p-5 ring-2 ring-emerald-500 bg-amber-50/20 outline-none cursor-text"
              : ""
          }`}
        >
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              hr: () => (
                <div className="my-9 border-t-2 border-dashed border-slate-300" />
              ),
              h2: ({ children }) => {
                const texto = obtenerTextoNodo(children).trim();
                const matchFase = texto.match(/^FASE\s*(\d+)\s*[:\-–]\s*(.*)$/i);

                if (matchFase) {
                  const numFase = matchFase[1];
                  const tituloFase = matchFase[2];
                  const estilo = ESTILOS_FASE[numFase] || ESTILOS_FASE["1"];

                  return (
                    <div
                      className={`mt-8 mb-4 rounded-xl border-l-4 px-5 py-3.5 shadow-xs ${estilo.contenedor}`}
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider ${estilo.badge}`}
                        >
                          FASE {numFase}
                        </span>
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wide opacity-80 ${estilo.titulo}`}
                        >
                          · {estilo.subtitulo}
                        </span>
                      </div>
                      <h2
                        className={`mt-1.5 text-base sm:text-lg font-extrabold tracking-tight !border-0 !p-0 !m-0 ${estilo.titulo}`}
                      >
                        {tituloFase}
                      </h2>
                    </div>
                  );
                }

                if (texto.toUpperCase().includes("DATOS DE IDENTIFICACIÓN")) {
                  return (
                    <div className="mt-6 mb-3 rounded-xl bg-slate-100 border-l-4 border-slate-700 px-4 py-2.5 text-slate-900 font-bold text-xs sm:text-sm uppercase tracking-wider">
                      📋 {children}
                    </div>
                  );
                }

                return (
                  <h2 className="mt-6 mb-2 text-base font-bold text-emerald-900 border-b border-emerald-200 pb-1">
                    {children}
                  </h2>
                );
              },
            }}
          >
            {limpiarHtmlEnMarkdown(contenidoFinal)}
          </ReactMarkdown>

          {/* Pie oficial: Fecha, Firma y Aviso de Generación con IA */}
          <footer className="mt-12 pt-6 border-t-2 border-slate-300 break-inside-avoid">
            <p className="text-sm text-slate-800 mb-8">
              En Santa Amalia (IESO Sierra La Mesta), a <strong>{fechaActual}</strong>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 mb-8 text-xs text-slate-700">
              <div className="border-t border-slate-400 pt-2">
                <p className="font-bold text-slate-900">Fdo.: El/La Docente de la Materia</p>
                <p className="text-slate-500 mt-8">Sello / Firma:</p>
              </div>
              <div className="border-t border-slate-400 pt-2">
                <p className="font-bold text-slate-900">
                  V.º B.º Departamento de Orientación / Jefatura de Estudios
                </p>
                <p className="text-slate-500 mt-8">Sello / Firma:</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-[11px] text-slate-600 leading-relaxed">
              <strong>Nota de transparencia tecnológica:</strong> Este documento pedagógico y sus
              materiales DUA asociados han sido elaborados con el apoyo de herramientas de
              Inteligencia Artificial (Co-Piloto de Adaptaciones Curriculares del IESO Sierra La
              Mesta), habiendo sido revisados, validados y adaptados por el profesorado responsable
              conforme a la normativa educativa vigente de Extremadura (Decretos 107/2022 y
              110/2022) y la LOPD/RGPD.
            </div>
          </footer>
        </article>
      </div>

      <div className="no-print flex justify-between items-center pt-2">
        <button
          type="button"
          onClick={onVolverFase4}
          className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          ← Volver a Fase 4
        </button>

        <button
          type="button"
          onClick={onNuevaAdaptacion}
          className="px-4 py-2 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
        >
          + Iniciar una nueva Adaptación Curricular
        </button>
      </div>
    </div>
  );
}
