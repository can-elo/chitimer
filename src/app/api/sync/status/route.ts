import { NextResponse } from "next/server";
import { auth, getAuthCapabilities } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const capabilities = getAuthCapabilities();

  let user: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
  } | null = null;

  if (capabilities.cloudReady) {
    try {
      const session = await auth();
      if (session?.user?.id) {
        user = {
          id: session.user.id,
          name: session.user.name ?? null,
          email: session.user.email ?? null,
          image: session.user.image ?? null,
        };
      }
    } catch {
      user = null;
    }
  }

  return NextResponse.json({
    cloudReady: capabilities.cloudReady,
    databaseConfigured: capabilities.databaseConfigured,
    providers: {
      github: capabilities.githubConfigured,
      google: capabilities.googleConfigured,
    },
    user,
  });
}
