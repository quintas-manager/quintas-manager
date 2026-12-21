import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/Sidebar";
import { FloatingActionButton } from "@/components/FloatingActionButton";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  const quintas = await prisma.quinta.findMany({
    where: { activa: true },
    select: { id: true, nombre: true, colorHex: true },
    orderBy: { nombre: "asc" },
  });

  return (
    <DashboardShell
      quintas={quintas}
      userName={session.user.name ?? session.user.email ?? "Usuario"}
      userRole={session.user.role}
    >
      {children}
      <FloatingActionButton />
    </DashboardShell>
  );
}
