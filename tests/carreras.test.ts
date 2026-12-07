/* Listado institucional (ID + MATRICULA) y estudiantes que no se enlazaban con su carrera. Datos inventados. */
import { describe, expect, it } from "vitest";
import { detectFile, extractPeople, guessMapping, pendientesDeCarrera, syncPatches } from "../src/lib/directory";
import type { Resultado, RosterEntry } from "../src/lib/types";

const res = (id: string, nombre: string): Resultado => ({ id, clase_id: "c", nombre, matricula: "", carrera: "", grupo: "", equipo: "", valores: [] });
const p = (nombre: string, carrera: string, matricula = ""): RosterEntry => ({ nombre, carrera, matricula, grupo: "", equipo: "", email: "", licencia: "" });

describe("listado con ID institucional y MATRICULA", () => {
  const rows = [
    ["PERIODO", "CAMPUS", "CARRERA", "ID", "MATRICULA", "NOMBRE", "ASIGNATURA", "RNC", "TELEFONO_RES", "TELEFONO_CEL", "CORREO_INST", "CORREO_PERS", "DOCENTE", "ID_DOCENTE"],
    [202630, 1, "DER", "A00000001", 20260001, "ANA LUCIA PEREZ GOMEZ", "ADM535", 1593, "1-809-0000", "1-829-0000", "a.perez@u.edu", "ana@x.com", "PROFE UNO", "A00009999"],
    [202630, 1, "ISO", "A00000002", 20250002, "JUAN CARLOS DIAZ ROSA", "ADM535", 1593, "1-809-0000", "--", "j.diaz@u.edu", "juan@x.com", "PROFE UNO", "A00009999"],
  ];
  it("usa la columna MATRICULA y no el ID genérico", () => {
    const m = guessMapping(rows, 0);
    expect(m[4]).toBe("matricula");
    expect(m[3]).toBe("ignorar");
    const k = detectFile(rows);
    expect(k.kind).toBe("listado");
    const ps = extractPeople(rows, 0, m);
    expect(ps[0]).toMatchObject({ matricula: "20260001", carrera: "DER" });
    // los datos privados nunca se leen
    expect(m[8]).toBe("privado"); expect(m[11]).toBe("privado");
  });
});

describe("enlace de carrera", () => {
  it("nombre más corto con un único candidato: recibe la carrera", () => {
    const out = syncPatches([res("r1", "PEREZ, ANA")], [p("ANA LUCIA PEREZ GOMEZ", "DER"), p("JUAN CARLOS DIAZ ROSA", "ISO")]);
    expect(out[0]).toMatchObject({ id: "r1", carrera: "DER" });
  });
  it("la misma persona repetida en el directorio con la misma carrera: no se queda sin carrera", () => {
    const out = syncPatches([res("r1", "Ana Pérez")], [p("ANA LUCIA PEREZ GOMEZ", "DER", "1"), p("ANA LUCIA PEREZ GOMEZ", "DER", "2")]);
    expect(out[0]).toMatchObject({ id: "r1", carrera: "DER" });
  });
  it("dos personas distintas con nombres parecidos: no adivina, lo deja para confirmar", () => {
    const dir = [p("ANA LUCIA PEREZ GOMEZ", "DER"), p("ANA MARIA PEREZ SOTO", "ISO")];
    expect(syncPatches([res("r1", "Ana Pérez")], dir)).toHaveLength(0);
    const pend = pendientesDeCarrera([res("r1", "Ana Pérez")], dir, []);
    expect(pend[0].candidatos.map((c) => c.carrera).sort()).toEqual(["DER", "ISO"]);
  });
  it("sin parecido en el directorio: aparece en pendientes sin sugerencias", () => {
    const pend = pendientesDeCarrera([res("r1", "Pedro Martínez")], [p("ANA LUCIA PEREZ GOMEZ", "DER")], []);
    expect(pend).toHaveLength(1); expect(pend[0].candidatos).toHaveLength(0);
  });
});

describe("sugerencias para confirmar", () => {
  it("clara si casi todo el nombre coincide; dudosa si solo comparten un nombre y un apellido sueltos", () => {
    const dir = [p("ANA LUCIA PEREZ GOMEZ", "DER"), p("MARIA PEREZ SOTO", "ISO"), p("LAURA JULIA PENA DIAZ", "IND")];
    const [a, b] = pendientesDeCarrera([res("r1", "PEREZ GOMEZ, ANA"), res("r2", "Pedro Laura Flores Díaz")], dir, []);
    expect(a.clara).toBe(true); expect(a.candidatos[0].carrera).toBe("DER");
    expect(b.clara).toBe(false); expect(b.candidatos[0].carrera).toBe("IND");
  });
});

describe("listados con formatos distintos", () => {
  const A = ["ANA LUCIA PEREZ GOMEZ", "DER"], B = ["JUAN CARLOS DIAZ ROSA", "ISO"], C = ["MARIA JOSE SOTO REYES", "ADM"];
  const casos: [string, unknown[][]][] = [
    ["carrera primero", [["Carrera", "Nombre del estudiante"], ...[A, B, C].map(([n, c]) => [c, n])]],
    ["título y filas vacías arriba", [["Listado ADM535"], [], ["#", "Alumno", "Programa"], ...[A, B, C].map((r, i) => [i + 1, ...r])]],
    ["encabezados sin sentido y carreras sin repetir", [["Col1", "Col2"], A, B, C, ["PEDRO LUIS MATOS VEGA", "FIN"]]],
    ["minúsculas y espacios", [[" nombre ", " carrera "], [" ana lucia  perez gomez ", " der "], ["juan carlos diaz rosa", "iso"], ["maria jose soto reyes", "adm"]]],
  ];
  it.each(casos)("%s", (_, rows) => {
    const k = detectFile(rows);
    expect(k.kind).toBe("listado");
    if (k.kind !== "listado") return;
    const ps = extractPeople(rows, k.header, k.mapping);
    expect(ps[0].carrera).toBe("DER");
    expect(ps.every((x) => x.nombre && x.carrera)).toBe(true);
  });
});
