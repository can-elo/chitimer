import NextAuth, { type NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  accounts,
  authSessions,
  users,
  verificationTokens,
} from "@/db/schema";

export interface AuthCapabilities {
  databaseConfigured: boolean;
  githubConfigured: boolean;
  googleConfigured: boolean;
  cloudReady: boolean;
}

export function getAuthCapabilities(): AuthCapabilities {
  const databaseConfigured = isDatabaseConfigured();
  const githubConfigured = Boolean(
    process.env.AUTH_GITHUB_ID?.trim() && process.env.AUTH_GITHUB_SECRET?.trim()
  );
  const googleConfigured = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()
  );
  const hasSecret = Boolean(process.env.AUTH_SECRET?.trim());

  return {
    databaseConfigured,
    githubConfigured,
    googleConfigured,
    cloudReady:
      databaseConfigured &&
      hasSecret &&
      (githubConfigured || googleConfigured),
  };
}

function buildAuthConfig(): NextAuthConfig {
  const providers: NextAuthConfig["providers"] = [];

  if (
    process.env.AUTH_GITHUB_ID?.trim() &&
    process.env.AUTH_GITHUB_SECRET?.trim()
  ) {
    providers.push(
      GitHub({
        clientId: process.env.AUTH_GITHUB_ID.trim(),
        clientSecret: process.env.AUTH_GITHUB_SECRET.trim(),
      })
    );
  }

  if (
    process.env.AUTH_GOOGLE_ID?.trim() &&
    process.env.AUTH_GOOGLE_SECRET?.trim()
  ) {
    providers.push(
      Google({
        clientId: process.env.AUTH_GOOGLE_ID.trim(),
        clientSecret: process.env.AUTH_GOOGLE_SECRET.trim(),
      })
    );
  }

  const db = getDb();

  return {
    trustHost: true,
    // Fallback dev secret solely prevents Auth.js throwing when running pure local Guest Mode without env vars
    secret:
      process.env.AUTH_SECRET?.trim() || "chitimer-local-guest-mode-placeholder",
    adapter: db
      ? DrizzleAdapter(db, {
          usersTable: users,
          accountsTable: accounts,
          sessionsTable: authSessions,
          verificationTokensTable: verificationTokens,
        })
      : undefined,
    session: {
      strategy: "jwt",
    },
    providers,
    callbacks: {
      jwt({ token, user }) {
        if (user?.id) {
          token.sub = user.id;
        }
        return token;
      },
      session({ session, token }) {
        if (session.user && token.sub) {
          session.user.id = token.sub;
        }
        return session;
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(buildAuthConfig());
