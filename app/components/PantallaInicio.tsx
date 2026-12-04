"use client";

import React, { useRef, useState } from "react";
import {
  MATERIAS_IESO,
  CURSOS_MATRICULACION,
  NIVELES_ADAPTACION,
  PERFILES_METODOLOGICOS,
  MEDIDAS_APOYO_OPCIONES,
} from "../data/curriculoExtremadura";

interface PantallaInicioProps {
  modo: "nuevo" | "pdf";
  setModo: (m: "nuevo" | "pdf") => void;
  tipoSalidaPdf: "material" | "acs";
  setTipoSalidaPdf: (t: "material" | "acs") => void;
  asignatura: string;
  setAsignatura: (v: string) => void;
  otraAsignatura: string;
  setOtraAsignatura: (v: string) => void;
  curso: string;
  setCurso: (v: string) => void;
  nivelAdaptado: string;
  setNivelAdaptado: (v: string) => void;
  metodologias: string[];
  setMetodologias: React.Dispatch<React.SetStateAction<string[]>>;
  medidasApoyo: string[];
  setMedidasApoyo: React.Dispatch<React.SetStateAction<string[]>>;
  observaciones: string;
  setObservaciones: (v: string) => void;
  nombrePdf: string;
  setNombrePdf: (v: string) => void;
  paginasPdf: number;
  setPaginasPdf: (v: number) => void;
  textoPdf: string;
  setTextoPdf: (v: string) => void;
  cargando: boolean;
  segundosEspera: number;
  onError: (msg: string) => void;
  onIniciarFase1: () => void;
}

export default function PantallaInicio({
  modo,
  setModo,
  tipoSalidaPdf,
  setTipoSalidaPdf,
  asignatura,
  setAsignatura,
  otraAsignatura,
  setOtraAsignatura,
  curso,
  setCurso,
  nivelAdaptado,
  setNivelAdaptado,
  metodologias,
  setMetodologias,
  medidasApoyo,
  setMedidasApoyo,
  observaciones,
  setObservaciones,
  nombrePdf,
  setNombrePdf,
  paginasPdf,
  setPaginasPdf,
  textoPdf,
  setTextoPdf,
  cargando,
  segundosEspera,
  onError,
  onIniciarFase1,
}: PantallaInicioProps) {
  const [subiendoPdf, setSubiendoPdf] = useState(false);
  const [otraMedidaTexto, setOtraMedidaTexto] = useState("");
  const inputPdfRef = useRef<HTMLInputElement | null>(null);

  const toggleSeleccion = (
    item: string,
    lista: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(lista.includes(item) ? lista.filter((i) => i !== item) : [...lista, item]);
  };

  const esOpcionOtras = (med: string) =>
    med.trim().toLowerCase() === "otras." || med.trim().toLowerCase() === "otras";

  const otrasMarcada = medidasApoyo.some(
    (m) => esOpcionOtras(m) || m.startsWith("Otras:")
  );

  const toggleMedidaApoyo = (med: string) => {
    if (esOpcionOtras(med)) {
      if (otrasMarcada) {
        setMedidasApoyo((prev) =>
          prev.filter((m) => !esOpcionOtras(m) && !m.startsWith("Otras:"))
        );
      } else {
        const valor = otraMedidaTexto.trim()
          ? `Otras: ${otraMedidaTexto.trim()}`
          : med;
        setMedidasApoyo((prev) => [...prev, valor]);
      }
      return;
    }
    toggleSeleccion(med, medidasApoyo, setMedidasApoyo);
  };

  const manejarCambioOtraMedida = (texto: string) => {
    setOtraMedidaTexto(texto);
    setMedidasApoyo((prev) => {
      const sinOtras = prev.filter(
        (m) => !esOpcionOtras(m) && !m.startsWith("Otras:")
      );
      const valor = texto.trim() ? `Otras: ${texto.trim()}` : "Otras.";
      return [...sinOtras, valor];
    });
  };

  const manejarSubidaPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    onError("");
    setSubiendoPdf(true);
    try {
      const formData = new FormData();
      formData.append("pdf", file);

      const res = await fetch("/api/leer-pdf", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Error al leer el archivo PDF.");

      setNombrePdf(data.nombreArchivo);
      setPaginasPdf(data.paginas);
      setTextoPdf(data.texto);
    } catch (err: unknown) {
      const mensaje = err instanceof Error ? err.message : "Error al leer el archivo PDF.";
      onError(mensaje);
      setNombrePdf("");
      setTextoPdf("");
    } finally {
      setSubiendoPdf(false);
    }
  };

  const formatearTiempo = (seg: number) => {
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="space-y-6">
      {/* Aviso LOPD */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
        <span className="text-base leading-none">🔒</span>
        <div>
          <strong>Protección de Datos (LOPD / RGPD):</strong> No introduzcas nombres, iniciales
          ni datos identificativos del alumnado. La herramienta redactará todo el documento de
          forma impersonal (<em>&ldquo;el alumnado&rdquo;</em>,{" "}
          <em>&ldquo;el/la estudiante&rdquo;</em>) y aplicará exclusivamente la{" "}
          <strong>escala oficial de calificación de 0 a 4</strong>.
        </div>
      </div>

      {/* 1. Selector Dual de Modo */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <h2 className="text-base font-bold text-slate-800 mb-3">
          1. Elige cómo quieres trabajar hoy
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setModo("nuevo")}
            className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
              modo === "nuevo"
                ? "border-emerald-700 bg-emerald-50/70"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="font-bold text-emerald-950 text-sm">
              ✨ Crear Programación ACS desde cero
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Genera paso a paso saberes básicos reducidos, criterios graduados, evaluación en
              escala 0-4, Situaciones de Aprendizaje y Canvas DUA conforme a los Decretos 107/2022
              y 110/2022.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setModo("pdf")}
            className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
              modo === "pdf"
                ? "border-emerald-700 bg-emerald-50/70"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="font-bold text-emerald-950 text-sm">
              📄 Adaptar un documento PDF existente
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Adjunta un examen, ficha de ejercicios o programación en PDF para rectificarlo y
              adaptarlo al nivel curricular y metodologías DUA seleccionadas.
            </p>
          </button>
        </div>

        {/* Carga de PDF y selector de tipo de documento a generar */}
        {modo === "pdf" && (
          <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
            <div>
              <p className="text-xs font-bold text-slate-700 mb-2">
                ¿Qué resultado necesitas obtener de este PDF?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTipoSalidaPdf("material")}
                  className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                    tipoSalidaPdf === "material"
                      ? "border-amber-600 bg-amber-50/80"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="font-bold text-slate-900 text-xs">
                    📝 Rectificar y Adaptar el propio Examen / Tarea
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Reescribe el examen o ficha ejercicio por ejercicio con lectura fácil,
                    apoyos visuales, ejemplos guía y escala 0-4 listo para entregar al alumnado.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTipoSalidaPdf("acs")}
                  className={`text-left p-3.5 rounded-xl border-2 transition cursor-pointer ${
                    tipoSalidaPdf === "acs"
                      ? "border-emerald-700 bg-emerald-50/80"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="font-bold text-slate-900 text-xs">
                    📋 Generar Programación ACS (11 apartados)
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1">
                    Elabora la Adaptación Curricular Significativa oficial de 5 fases del IESO
                    Sierra La Mesta tomando el PDF como referencia.
                  </p>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {nombrePdf
                    ? `Documento cargado: ${nombrePdf} (${paginasPdf} pág.)`
                    : "Selecciona el documento PDF a adaptar"}
                </p>
                <p className="text-xs text-slate-500">
                  Se extraerá el texto automáticamente para transformarlo según tus indicaciones.
                </p>
              </div>
              <div>
                <input
                  ref={inputPdfRef}
                  type="file"
                  accept="application/pdf"
                  onChange={manejarSubidaPdf}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={subiendoPdf}
                  onClick={() => inputPdfRef.current?.click()}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
                >
                  {subiendoPdf
                    ? "Extrayendo texto..."
                    : nombrePdf
                    ? "Cambiar PDF"
                    : "Subir archivo PDF"}
                </button>
              </div>
            </div>

            {textoPdf && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Vista previa del contenido extraído (puedes editarlo si lo deseas):
                </label>
                <textarea
                  rows={4}
                  value={textoPdf}
                  onChange={(e) => setTextoPdf(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-white text-slate-700"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. Datos de Identificación */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-800">
          2. Datos curriculares base (se registran una sola vez)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Materia / Asignatura
            </label>
            <select
              value={asignatura}
              onChange={(e) => setAsignatura(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {MATERIAS_IESO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            {asignatura === "Otra materia / Taller" && (
              <input
                type="text"
                placeholder="Escribe el nombre de la materia..."
                value={otraAsignatura}
                onChange={(e) => setOtraAsignatura(e.target.value)}
                className="mt-2 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Curso de matriculación
            </label>
            <select
              value={curso}
              onChange={(e) => setCurso(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {CURSOS_MATRICULACION.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nivel de adaptación curricular (NCC)
            </label>
            <select
              value={nivelAdaptado}
              onChange={(e) => setNivelAdaptado(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              {NIVELES_ADAPTACION.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3, 4 y 5. Metodologías DUA y Medidas */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-800 mb-2">
            3. Enfoques metodológicos y pautas DUA a priorizar
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {PERFILES_METODOLOGICOS.map((met) => {
              const marcada = metodologias.includes(met);
              const tieneTitulo = met.includes(": ");
              const titulo = tieneTitulo ? met.split(": ")[0] : "";
              const descripcion = tieneTitulo ? met.split(": ").slice(1).join(": ") : met;

              return (
                <label
                  key={met}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs cursor-pointer transition ${
                    marcada
                      ? "border-emerald-600 bg-emerald-50/70 text-emerald-950"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={marcada}
                    onChange={() => toggleSeleccion(met, metodologias, setMetodologias)}
                    className="mt-0.5 accent-emerald-700"
                  />
                  <span>
                    {tieneTitulo && (
                      <strong className="font-semibold text-slate-900">{titulo}: </strong>
                    )}
                    {descripcion}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="text-base font-bold text-slate-800 mb-2">
            4. Medidas de atención a la diversidad y coordinación
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {MEDIDAS_APOYO_OPCIONES.map((med) => {
              const esOtras = esOpcionOtras(med);
              const marcada = esOtras ? otrasMarcada : medidasApoyo.includes(med);

              return (
                <div
                  key={med}
                  className={`rounded-lg border text-xs transition ${
                    marcada
                      ? "border-emerald-600 bg-emerald-50/70 text-emerald-950 font-medium"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <label className="flex items-start gap-2.5 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marcada}
                      onChange={() => toggleMedidaApoyo(med)}
                      className="mt-0.5 accent-emerald-700"
                    />
                    <span>{med}</span>
                  </label>

                  {esOtras && marcada && (
                    <div className="px-3 pb-3 pt-0.5">
                      <input
                        type="text"
                        placeholder="Especifica otra medida o apoyo (sin datos personales)..."
                        value={otraMedidaTexto}
                        onChange={(e) => manejarCambioOtraMedida(e.target.value)}
                        className="w-full border border-emerald-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-800 font-normal focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            5. Observaciones o instrucciones específicas de adaptación (opcional, sin datos
            personales)
          </label>
          <textarea
            rows={2}
            placeholder="Ej: Reducir el número de apartados por pregunta, añadir opciones para marcar con X, incluir ejemplo resuelto en cada ejercicio..."
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            className="w-full border border-slate-300 rounded-lg p-3 text-sm"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            disabled={cargando}
            onClick={onIniciarFase1}
            className="w-full sm:w-auto px-6 py-3 bg-emerald-800 hover:bg-emerald-700 disabled:bg-slate-400 text-white font-bold rounded-xl shadow-sm transition cursor-pointer"
          >
            {cargando
              ? `Generando Fase 1... (${formatearTiempo(segundosEspera)})`
              : "Comenzar y Generar Fase 1 →"}
          </button>
        </div>
      </div>
    </div>
  );
}
