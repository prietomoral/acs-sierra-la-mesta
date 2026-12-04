"use client";

import React, { useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { NOMBRES_FASES } from "./BarraProgreso";

function limpiarBloquesCodigoYArteAscii(texto: string): string {
  // 1. Elimina envoltorios ```markdown ... ``` o ``` ... ``` que impiden renderizar tablas y encabezados
  let limpio = texto
    .replace(/^```(?:markdown|md|text)?\s*\n?/gim, "")
    .replace(/\n?```\s*$/gim, "")
    .replace(/```(?:markdown|md|text)?/gi, "");

  // 2. Limpia recuadros ASCII (+---+) y bordes | ... | sueltos que desbordan al imprimir PDF
  limpio = limpio
    .replace(/^\s*\+[-=+]+\+\s*$/gm, "")
    .replace(/^\s*\|\s*([^|\n]+?)\s*\|\s*$/gm, "> $1");

  return limpio;
}

function repararTablasMarkdownRotas(texto: string): string {
  const lineas = texto.split("\n");
  const resultado: string[] = [];
  let enTabla = false;
  let numColumnas = 0;
  let bufferFila = "";

  const contarPipes = (str: string) => {
    const trimmed = str.trim();
    if (!trimmed.startsWith("|")) return 0;
    const sinBordes = trimmed.replace(/^\|/, "").replace(/\|$/, "");
    return sinBordes.split("|").length;
  };

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    const trimmed = linea.trim();

    if (!enTabla) {
      if (
        trimmed.startsWith("|") &&
        i + 1 < lineas.length &&
        /^\|[\s:\-\|]+\|$/.test(lineas[i + 1].trim())
      ) {
        enTabla = true;
        numColumnas = contarPipes(trimmed);
        resultado.push(trimmed);
        resultado.push(lineas[i + 1].trim());
        i++;
      } else {
        resultado.push(linea);
      }
    } else {
      if (trimmed === "" || trimmed.startsWith("#") || trimmed === "---") {
        if (bufferFila) {
          resultado.push(bufferFila);
          bufferFila = "";
        }
        enTabla = false;
        numColumnas = 0;
        resultado.push(linea);
        continue;
      }

      if (!bufferFila) {
        if (
          trimmed.startsWith("|") &&
          trimmed.endsWith("|") &&
          contarPipes(trimmed) === numColumnas
        ) {
          resultado.push(trimmed);
        } else {
          bufferFila = trimmed;
        }
      } else {
        bufferFila += " · " + trimmed.replace(/^\|+/, "");
        if (bufferFila.endsWith("|") && contarPipes(bufferFila) >= numColumnas) {
          resultado.push(bufferFila);
          bufferFila = "";
        }
      }
    }
  }

  if (bufferFila) {
    resultado.push(bufferFila);
  }

  return resultado.join("\n");
}

export function limpiarHtmlEnMarkdown(texto: string) {
  if (!texto) return "";
  const sinBloquesCodigo = limpiarBloquesCodigoYArteAscii(texto);
  const sinHtml = sinBloquesCodigo
    .replace(/<br\s*\/?>\s*([•\-\*]|\d+\.)/gi, " · $1")
    .replace(/<br\s*\/?>/gi, " · ")
    .replace(/\s*(rowspan|colspan)=["']?\d+["']?/gi, "");

  return repararTablasMarkdownRotas(sinHtml);
}

interface PantallaFaseProps {
  pasoActual: number;
  contenido: string;
  onActualizarContenido: (nuevoTexto: string) => void;
  cargando: boolean;
  segundosEspera: number;
  onRegenerarConAjuste: (ajuste: string) => void;
  onVolver: () => void;
  onAvanzar: () => void;
}

export default function PantallaFase({
  pasoActual,
  contenido,
  onActualizarContenido,
  cargando,
  segundosEspera,
  onRegenerarConAjuste,
  onVolver,
  onAvanzar,
}: PantallaFaseProps) {
  const [editandoVisual, setEditandoVisual] = useState(false);
  const [instruccionAjuste, setInstruccionAjuste] = useState("");
  const contenedorEditableRef = useRef<HTMLElement>(null);

  const formatearTiempo = (seg: number) => {
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const alternarEdicionVisual = () => {
    if (editandoVisual && contenedorEditableRef.current) {
      onActualizarContenido(contenedorEditableRef.current.innerText);
    }
    setEditandoVisual(!editandoVisual);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Revisión pedagógica intermedia
            </span>
            <h2 className="text-xl font-bold text-slate-900">
              {NOMBRES_FASES[pasoActual].titulo}
            </h2>
          </div>
          <button
            type="button"
            onClick={alternarEdicionVisual}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
              editandoVisual
                ? "bg-emerald-700 text-white hover:bg-emerald-600 shadow-sm"
                : "border border-slate-300 hover:bg-slate-100 text-slate-700"
            }`}
          >
            {editandoVisual
              ? "✅ Guardar cambios"
              : "✏️ Editar directamente en el documento"}
          </button>
        </div>

        {editandoVisual && (
          <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-3.5 py-2 rounded-lg">
            Modo edición activo: haz clic en cualquier párrafo o celda de la tabla para
            modificarlo directamente como en Word o Google Docs.
          </div>
        )}

        <article
          ref={contenedorEditableRef}
          contentEditable={editandoVisual}
          suppressContentEditableWarning={true}
          className={`documento-pedagogico max-w-none rounded-xl transition ${
            editandoVisual
              ? "p-5 ring-2 ring-emerald-500 bg-amber-50/20 outline-none cursor-text"
              : ""
          }`}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {limpiarHtmlEnMarkdown(contenido)}
          </ReactMarkdown>
        </article>
      </div>

      {/* Panel de Decisión del Docente */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-800">¿Cómo deseas continuar?</h3>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Opcional: pídele cambios a la IA en lenguaje natural (ej. 'añade una rúbrica más sencilla')..."
            value={instruccionAjuste}
            onChange={(e) => setInstruccionAjuste(e.target.value)}
            className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm"
          />
          <button
            type="button"
            disabled={cargando || !instruccionAjuste.trim()}
            onClick={() => {
              if (editandoVisual && contenedorEditableRef.current) {
                onActualizarContenido(contenedorEditableRef.current.innerText);
                setEditandoVisual(false);
              }
              onRegenerarConAjuste(instruccionAjuste);
              setInstruccionAjuste("");
            }}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            {cargando ? "Aplicando ajuste..." : "Regenerar con estos cambios"}
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={cargando}
            onClick={onVolver}
            className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            ← Volver al paso anterior
          </button>

          <button
            type="button"
            disabled={cargando}
            onClick={() => {
              if (editandoVisual && contenedorEditableRef.current) {
                onActualizarContenido(contenedorEditableRef.current.innerText);
                setEditandoVisual(false);
              }
              onAvanzar();
            }}
            className="px-6 py-3 bg-emerald-800 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            {cargando
              ? `Generando ${NOMBRES_FASES[pasoActual + 1].corto}... (${formatearTiempo(
                  segundosEspera
                )})`
              : pasoActual === 4
              ? "Aprobar y Compilar Documento Final (Fase 5) →"
              : `Aprobar y pasar a ${NOMBRES_FASES[pasoActual + 1].titulo} →`}
          </button>
        </div>
      </div>
    </div>
  );
}