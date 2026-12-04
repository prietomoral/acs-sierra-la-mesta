"use client";

import React from "react";

export const NOMBRES_FASES = [
  { num: 0, titulo: "Configuración Inicial", corto: "Inicio" },
  { num: 1, titulo: "Fase 1: Saberes y Criterios", corto: "Fase 1" },
  { num: 2, titulo: "Fase 2: Evaluación (0-4)", corto: "Fase 2" },
  { num: 3, titulo: "Fase 3: Situaciones y DUA", corto: "Fase 3" },
  { num: 4, titulo: "Fase 4: Apoyos y Canvas", corto: "Fase 4" },
  { num: 5, titulo: "Fase 5: Documento Final", corto: "Doc. Final" },
];

interface BarraProgresoProps {
  pasoActual: number;
  contenidosFases: Record<number, string>;
  cargando: boolean;
  onCambiarPaso: (paso: number) => void;
}

export default function BarraProgreso({
  pasoActual,
  contenidosFases,
  cargando,
  onCambiarPaso,
}: BarraProgresoProps) {
  return (
    <header className="no-print bg-emerald-900 text-white shadow-md">
      <div className="max-w-5xl mx-auto px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-emerald-200 font-semibold">
            IESO Sierra La Mesta · Atención a la Diversidad (Extremadura)
          </p>
          <h1 className="text-xl sm:text-2xl font-bold mt-0.5">
            Co-Piloto de Adaptaciones Curriculares (ACS / DUA)
          </h1>
        </div>
        <div className="text-xs bg-emerald-800/80 border border-emerald-700 rounded-lg px-3 py-2 text-emerald-100">
          <div>
            Curso Académico: <strong>2026/2027</strong>
          </div>
          <div>
            Escala oficial: <strong>0 a 4</strong> · LOPD Protegida
          </div>
        </div>
      </div>

      {/* Barra de progreso de las 5 fases */}
      <div className="bg-emerald-950/60 border-t border-emerald-800">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between overflow-x-auto gap-2">
          {NOMBRES_FASES.map((f) => {
            const completado = f.num > 0 && Boolean(contenidosFases[f.num]);
            const activo = pasoActual === f.num;
            const accesible = f.num === 0 || completado || f.num <= pasoActual;

            return (
              <button
                key={f.num}
                type="button"
                disabled={!accesible || cargando}
                onClick={() => accesible && onCambiarPaso(f.num)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  activo
                    ? "bg-white text-emerald-900 shadow font-bold"
                    : completado
                    ? "bg-emerald-700 text-white hover:bg-emerald-600"
                    : "text-emerald-300/60 cursor-not-allowed"
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                    activo
                      ? "bg-emerald-800 text-white"
                      : completado
                      ? "bg-emerald-950 text-emerald-200"
                      : "bg-emerald-900/60 text-emerald-400"
                  }`}
                >
                  {completado && !activo ? "✓" : f.num}
                </span>
                <span>{f.corto}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}