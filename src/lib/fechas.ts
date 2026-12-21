/**
 * Las reservas se guardan con la fecha en UTC, pero las más viejas quedaron a
 * las 00:00 y las nuevas a las 12:00. Para decidir si dos reservas se pisan
 * hay que comparar por DÍA, no por hora: el que egresa a las 10 y el que
 * ingresa a las 14 del mismo día NO se pisan.
 *
 * Dos reservas se superponen si:
 *   existente.fechaInicio < día(nueva.fechaFin) 00:00   Y
 *   existente.fechaFin    > día(nueva.fechaInicio) 23:59:59.999
 */
export function rangoConflicto(inicio: Date, fin: Date) {
  const finDia = new Date(
    Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth(), fin.getUTCDate(), 0, 0, 0, 0),
  );
  const inicioDiaFin = new Date(
    Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate(), 23, 59, 59, 999),
  );
  return {
    fechaInicio: { lt: finDia },
    fechaFin:    { gt: inicioDiaFin },
  };
}
