// Crea la quinta "La Serena" (4 personas) con la misma configuración que El Descanso:
// vinculada a las mismas temporadas y como lugar en el cronograma de limpieza.
// Es idempotente: se puede correr más de una vez sin duplicar nada.
//
// Uso:  node --env-file=.env scripts/crear-la-serena.mjs
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const QUINTA_ID = "quinta-la-serena";
const LUGAR_ID  = "lugar-la-serena";
const MODELO_ID = "quinta-el-descanso";

async function main() {
  const modelo = await prisma.quinta.findUnique({ where: { id: MODELO_ID } });
  if (!modelo) throw new Error(`No existe la quinta modelo ${MODELO_ID}`);

  const quinta = await prisma.quinta.upsert({
    where: { id: QUINTA_ID },
    update: {},
    create: {
      id: QUINTA_ID,
      nombre: "La Serena",
      descripcion: "Quinta cómoda y tranquila para grupos de hasta 4 personas.",
      capacidadAdultos: 4,
      capacidadNinos: 0,
      colorHex: "#7c3aed",
      activa: true,
    },
  });
  console.log("✔ Quinta:", quinta.nombre, quinta.id);

  // Mismas temporadas que El Descanso
  const temporadas = await prisma.temporadaQuinta.findMany({ where: { quintaId: MODELO_ID } });
  const vinc = await prisma.temporadaQuinta.createMany({
    data: temporadas.map((t) => ({ temporadaId: t.temporadaId, quintaId: QUINTA_ID })),
    skipDuplicates: true,
  });
  console.log(`✔ Temporadas vinculadas: ${vinc.count} nuevas (de ${temporadas.length})`);

  // Lugar de limpieza: va a continuación de las quintas (orden 3); corre las casas una posición
  const yaExiste = await prisma.lugarLimpieza.findUnique({ where: { id: LUGAR_ID } });
  if (yaExiste) {
    console.log("• Lugar de limpieza ya existía, no se toca");
  } else {
    await prisma.$transaction([
      prisma.lugarLimpieza.updateMany({ where: { orden: { gte: 3 } }, data: { orden: { increment: 1 } } }),
      prisma.lugarLimpieza.create({ data: { id: LUGAR_ID, nombre: "La Serena", activo: true, orden: 3 } }),
    ]);
    console.log("✔ Lugar de limpieza creado (orden 3)");
  }
}

main()
  .catch((e) => { console.error("✘", e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
