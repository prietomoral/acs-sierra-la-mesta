"use client";

import React, { useState } from "react";
import {
  MATERIAS_IESO,
  CURSOS_MATRICULACION,
  NIVELES_ADAPTACION,
  PERFILES_METODOLOGICOS,
  MEDIDAS_APOYO_OPCIONES,
} from "./data/curriculoExtremadura";
import BarraProgreso from "./components/BarraProgreso";
import PantallaInicio from "./components/PantallaInicio";
import PantallaFase from "./components/PantallaFase";
import DocumentoFinal from "./components/DocumentoFinal";

export default function CoPilotoACSPage() {
  const [pasoActual, setPasoActual] = useState<number>(0);
  const [modo, setModo] = useState<"nuevo" | "pdf">("nuevo");
  const [tipoSalidaPdf, setTipoSalidaPdf] = useState<"material" | "acs">("material");

  const [asignatura, setAsignatura] = useState<string>(MATERIAS_IESO[0]);
  const [otraAsignatura, setOtraAsignatura] = useState<string>("");
  const [curso, setCurso] = useState<string>(CURSOS_MATRICULACION[0]);
  const [nivelAdaptado, setNivelAdaptado] = useState<string>(NIVELES_ADAPTACION[2]);
  const [metodologias, setMetodologias] = useState<string[]>([
    PERFILES_METODOLOGICOS[0],
    PERFILES_METODOLOGICOS[1],
  ]);
  const [medidasApoyo, setMedidasApoyo] = useState<string[]>([
    MEDIDAS_APOYO_OPCIONES[0],
    MEDIDAS_APOYO_OPCIONES[3],
  ]);
  const [observaciones, setObservaciones] = useState<string>("");

  const [nombrePdf, setNombrePdf] = useState<string>("");
  const [paginasPdf, setPaginasPdf] = useState<number>(0);
  const [textoPdf, setTextoPdf] = useState<string>("");

  const [contenidosFases, setContenidosFases] = useState<Record<number, string>>({});
  const [cargando, setCargando] = useState<boolean>(false);
  const [segundosEspera, setSegundosEspera] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>("");

  const materiaFinal =
    asignatura === "Otra materia / Taller" && otraAsignatura.trim()
      ? otraAsignatura.trim()
      : asignatura;

  const ejecutarFase = async (numeroFase: number, ajusteOpcional: string = "") => {
    if (modo === "pdf" && !textoPdf.trim()) {
      setErrorMsg("Adjunta un archivo PDF o pega el texto del documento a adaptar.");
      return;
    }

    setErrorMsg("");
    setCargando(true);
    setSegundosEspera(0);

    const intervalo = setInterval(() => {
      setSegundosEspera((prev) => prev + 1);
    }, 1000);

    try {
      const res = await fetch("/api/generar-fase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fase: numeroFase,
          modo,
          tipoSalidaPdf,
          datosBase: {
            asignatura: materiaFinal,
            curso,
            nivelAdaptado,
            metodologias,
            medidasApoyo,
            observaciones,
          },
          textoPdf: modo === "pdf" ? textoPdf : "",
          instruccionAjuste: ajusteOpcional,
          fasesPrevias: {
            fase1: contenidosFases[1] || "",
            fase2: contenidosFases[2] || "",
            fase3: contenidosFases[3] || "",
            fase4: contenidosFases[4] || "",
          },
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar esta fase.");

      setContenidosFases((prev) => ({
        ...prev,
        [numeroFase]: data.contenido,
      }));
      setPasoActual(numeroFase);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      setErrorMsg(err.message || "Error inesperado al conectar con el servidor.");
    } finally {
      clearInterval(intervalo);
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <BarraProgreso
        pasoActual={pasoActual}
        contenidosFases={contenidosFases}
        cargando={cargando}
        onCambiarPaso={setPasoActual}
      />

      <main className="max-w-5xl mx-auto px-4 py-6">
        {pasoActual > 0 && pasoActual < 5 && (
          <div className="no-print mb-5 bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
              <span>
                <strong className="text-slate-500">Materia:</strong>{" "}
                <span className="font-semibold text-emerald-900">{materiaFinal}</span>
              </span>
              <span>
                <strong className="text-slate-500">Curso:</strong>{" "}
                <span className="font-semibold text-slate-800">{curso}</span>
              </span>
              <span>
                <strong className="text-slate-500">Nivel adaptado:</strong>{" "}
                <span className="font-semibold text-slate-800">{nivelAdaptado}</span>
              </span>
              {modo === "pdf" && nombrePdf && (
                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full text-xs font-medium">
                  PDF: {nombrePdf} ({tipoSalidaPdf === "material" ? "Adaptación Examen/Tarea" : "ACS 11 puntos"})
                </span>
              )}
            </div>
            <span className="text-xs text-slate-400">
              Datos bloqueados (LOPD activa · Sin datos personales)
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="no-print mb-5 bg-red-50 border-l-4 border-red-600 text-red-800 p-4 rounded-r-lg text-sm">
            <strong>Aviso:</strong> {errorMsg}
          </div>
        )}

        {pasoActual === 0 && (
          <PantallaInicio
            modo={modo}
            setModo={setModo}
            tipoSalidaPdf={tipoSalidaPdf}
            setTipoSalidaPdf={setTipoSalidaPdf}
            asignatura={asignatura}
            setAsignatura={setAsignatura}
            otraAsignatura={otraAsignatura}
            setOtraAsignatura={setOtraAsignatura}
            curso={curso}
            setCurso={setCurso}
            nivelAdaptado={nivelAdaptado}
            setNivelAdaptado={setNivelAdaptado}
            metodologias={metodologias}
            setMetodologias={setMetodologias}
            medidasApoyo={medidasApoyo}
            setMedidasApoyo={setMedidasApoyo}
            observaciones={observaciones}
            setObservaciones={setObservaciones}
            nombrePdf={nombrePdf}
            setNombrePdf={setNombrePdf}
            paginasPdf={paginasPdf}
            setPaginasPdf={setPaginasPdf}
            textoPdf={textoPdf}
            setTextoPdf={setTextoPdf}
            cargando={cargando}
            segundosEspera={segundosEspera}
            onError={setErrorMsg}
            onIniciarFase1={() => ejecutarFase(1)}
          />
        )}

        {pasoActual >= 1 && pasoActual <= 4 && (
          <PantallaFase
            pasoActual={pasoActual}
            contenido={contenidosFases[pasoActual] || ""}
            onActualizarContenido={(txt) =>
              setContenidosFases((prev) => ({ ...prev, [pasoActual]: txt }))
            }
            cargando={cargando}
            segundosEspera={segundosEspera}
            onRegenerarConAjuste={(ajuste) => ejecutarFase(pasoActual, ajuste)}
            onVolver={() => setPasoActual(pasoActual - 1)}
            onAvanzar={() => ejecutarFase(pasoActual + 1)}
          />
        )}

        {pasoActual === 5 && (
          <DocumentoFinal
            contenidoFinal={contenidosFases[5] || ""}
            onActualizarFinal={(txt) =>
              setContenidosFases((prev) => ({ ...prev, 5: txt }))
            }
            onVolverFase4={() => setPasoActual(4)}
            onNuevaAdaptacion={() => {
              setContenidosFases({});
              setPasoActual(0);
            }}
          />
        )}
      </main>
    </div>
  );
}