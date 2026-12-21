import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rangoConflicto } from "@/lib/fechas";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const { searchParams } = req.nextUrl;
  const quintaId   = searchParams.get("quintaId");
  const desde      = searchParams.get("desde");
  const hasta      = searchParams.get("hasta");
  const excludeId  = searchParams.get("excludeId");

  if (!quintaId || !desde || !hasta) {
    return NextResponse.json({ error: "Parámetros requeridos" }, { status: 400 });
  }

  // Parse as noon UTC to match how dates are stored (parseISODateUTC uses 12:00:00Z).
  // Using midnight UTC (new Date("YYYY-MM-DD")) causes false conflicts when
  // nueva.fechaInicio === existing.fechaFin, since noon > midnight is true.
  function parseDate(iso: string): Date {
    return new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  }

  const conflicto = await prisma.reserva.findFirst({
    where: {
      quintaId,
      estado: { in: ["PENDIENTE", "CONFIRMADA"] },
      ...rangoConflicto(parseDate(desde), parseDate(hasta)),
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    include: {
      cliente: { select: { nombre: true, apellido: true } },
    },
  });

  if (!conflicto) {
    return NextResponse.json({ disponible: true });
  }

  return NextResponse.json({
    disponible: false,
    conflicto: {
      clienteNombre:  `${conflicto.cliente.nombre} ${conflicto.cliente.apellido}`,
      fechaInicio:    conflicto.fechaInicio.toISOString(),
      fechaFin:       conflicto.fechaFin.toISOString(),
      estado:         conflicto.estado,
    },
  });
}
