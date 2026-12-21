export type TipoAlquilerKey = "DIA" | "FIN_DE_SEMANA" | "SEMANA" | "QUINCENA" | "MES";
export type Precios = Partial<Record<TipoAlquilerKey, number>>;

export interface SugerenciaPrecio {
  total: number;
  noches: number;
  /** Tipo de alquiler que mejor describe la estadía (el tramo más grande usado) */
  tipoPrincipal: TipoAlquilerKey;
  /** Una línea por tramo, para mostrar cómo se calculó */
  detalle: string[];
}

const NOCHES: Record<"MES" | "QUINCENA" | "SEMANA", number> = { MES: 30, QUINCENA: 15, SEMANA: 7 };
const NOMBRE: Record<"MES" | "QUINCENA" | "SEMANA", [string, string]> = {
  MES: ["mes", "meses"],
  QUINCENA: ["quincena", "quincenas"],
  SEMANA: ["semana", "semanas"],
};

function usd(n: number) {
  return `USD ${n.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
}

function diasEntre(inicio: string, fin: string) {
  const a = Date.parse(`${inicio}T12:00:00Z`);
  const b = Date.parse(`${fin}T12:00:00Z`);
  return Math.round((b - a) / 86400000);
}

/**
 * Sugiere el precio de una estadía a partir de la tabla de precios de la temporada.
 *
 * Reglas (son una sugerencia, el monto final siempre se puede editar):
 *  - Viernes a domingo (2 noches) → precio de FIN_DE_SEMANA, si está cargado.
 *  - Si no, se arma con los tramos más grandes primero: mes (30 noches),
 *    quincena (15), semana (7) y las noches sueltas a precio de DÍA.
 *  - Un tramo sin precio cargado se salta y esas noches se cobran como DÍA.
 *  - Una reserva de un solo día (ingreso = egreso) cuenta como 1 día.
 *  - Sin precio de DÍA y con noches sueltas, no se sugiere nada.
 */
export function sugerirPrecio(
  fechaInicio: string,
  fechaFin: string,
  precios: Precios,
): SugerenciaPrecio | null {
  if (!fechaInicio || !fechaFin) return null;
  const diff = diasEntre(fechaInicio, fechaFin);
  if (!Number.isFinite(diff) || diff < 0) return null;
  const noches = Math.max(diff, 1);

  const dow = new Date(`${fechaInicio}T12:00:00Z`).getUTCDay(); // 5 = viernes
  const fds = precios.FIN_DE_SEMANA ?? 0;
  if (diff === 2 && dow === 5 && fds > 0) {
    return {
      total: fds,
      noches,
      tipoPrincipal: "FIN_DE_SEMANA",
      detalle: [`Fin de semana (viernes a domingo): ${usd(fds)}`],
    };
  }

  let resto = noches;
  let total = 0;
  let tipoPrincipal: TipoAlquilerKey | null = null;
  const detalle: string[] = [];

  for (const tipo of ["MES", "QUINCENA", "SEMANA"] as const) {
    const precio = precios[tipo] ?? 0;
    if (precio <= 0) continue;
    const cantidad = Math.floor(resto / NOCHES[tipo]);
    if (cantidad < 1) continue;
    total += cantidad * precio;
    resto -= cantidad * NOCHES[tipo];
    tipoPrincipal ??= tipo;
    detalle.push(
      `${cantidad} ${NOMBRE[tipo][cantidad === 1 ? 0 : 1]} × ${usd(precio)} = ${usd(cantidad * precio)}`,
    );
  }

  if (resto > 0) {
    const dia = precios.DIA ?? 0;
    if (dia <= 0) return null;
    total += resto * dia;
    tipoPrincipal ??= "DIA";
    detalle.push(`${resto} ${resto === 1 ? "noche" : "noches"} × ${usd(dia)} = ${usd(resto * dia)}`);
  }

  return { total, noches, tipoPrincipal: tipoPrincipal ?? "DIA", detalle };
}
