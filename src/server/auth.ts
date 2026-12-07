/**
 * Auth.js v5 (next-auth) — magic-link for creators/agencies; Credentials for
 * platform admins only. Open self sign-up by default; optional AUTH_INVITE_ONLY.
 * Fail closed when AUTH_SECRET / DATABASE_URL missing.
 */
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import { eq } from 'drizzle-orm';
import NextAuth from 'next-auth';
import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Resend from 'next-auth/providers/resend';
import { z } from 'zod';

import { getDb } from '@/src/db/client';
import {
  authAccounts,
  authSessions,
  authUsers,
  authVerificationTokens,
} from '@/src/db/schema';
import {
  canEmailSignIn,
  canUsePlatformAdminCredentials,
  ensureProductUserLinked,
  findProductUserByAuthUserId,
  findProductUserByEmail,
  normaliseEmail,
  parsePlatformAdminEmails,
} from '@/src/modules/auth';
import { createMailer, sendWelcomeEmail } from '@/src/modules/email';
import {
  magicLinkHtml,
  magicLinkSubject,
  magicLinkText,
} from '@/src/modules/email/templates/magic-link';
import { authSecretForInit, isAuthConfigured } from '@/src/server/auth-configured';
import { getEnv } from '@/src/server/env';
import { safeNext } from '@/src/server/post-login-path';

/** Magic-link lifetime (docs/EMAILS.md `{expiryMinutes}`). */
export const MAGIC_LINK_MAX_AGE_SECONDS = 30 * 60;

/** Credentials provider id for platform-admin email+password. */
export const ADMIN_CREDENTIALS_PROVIDER_ID = 'admin-credentials';

function inviteOptionsFromEnv() {
  const env = getEnv();
  const adminEmails = [env.PLATFORM_ADMIN_EMAILS, env.ADMIN_EMAILS]
    .filter((v) => v && v.trim().length > 0)
    .join(',');
  return {
    inviteOnly: env.AUTH_INVITE_ONLY === true,
    platformAdminEmails: parsePlatformAdminEmails(adminEmails),
  };
}

function buildProviders(): NextAuthConfig['providers'] {
  if (!isAuthConfigured()) {
    // Empty providers: CI/build without secrets. Login UI explains configuration.
    return [];
  }

  const env = getEnv();

  return [
    Resend({
      apiKey: env.RESEND_API_KEY || 'unused-when-console-mailer',
      from: env.EMAIL_FROM,
      maxAge: MAGIC_LINK_MAX_AGE_SECONDS,
      async sendVerificationRequest({ identifier, url, expires }) {
        if (!isAuthConfigured()) {
          throw new Error('Auth is not configured');
        }
        const mailer = createMailer({
          resendApiKey: env.RESEND_API_KEY,
          emailFrom: env.EMAIL_FROM,
          emailReplyTo: env.EMAIL_REPLY_TO || undefined,
        });
        const expiryMinutes = Math.max(
          1,
          Math.round((expires.getTime() - Date.now()) / 60_000),
        );
        const result = await mailer.send({
          to: identifier,
          subject: magicLinkSubject(),
          text: magicLinkText({ magicLinkUrl: url, expiryMinutes }),
          html: magicLinkHtml({ magicLinkUrl: url, expiryMinutes }),
        });
        if (!result.ok) {
          console.info('[email:e1]', {
            error: result.error ?? 'send_failed',
            via: env.RESEND_API_KEY.trim() ? 'resend' : 'console',
          });
          throw new Error('Failed to send magic link');
        }
      },
    }),
    Credentials({
      id: ADMIN_CREDENTIALS_PROVIDER_ID,
      name: 'Platform admin',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(raw) {
        if (!isAuthConfigured()) return null;

        const parsed = z
          .object({
            email: z.string().trim().email().max(320),
            password: z.string().min(1).max(200),
          })
          .safeParse(raw);
        if (!parsed.success) return null;

        const env = getEnv();
        const configuredPassword = env.PLATFORM_ADMIN_PASSWORD;
        if (!configuredPassword) return null;

        const email = normaliseEmail(parsed.data.email);
        const invite = inviteOptionsFromEnv();
        const product = await findProductUserByEmail(getDb(), email);

        const allowed = canUsePlatformAdminCredentials({
          email,
          password: parsed.data.password,
          configuredPassword,
          platformAdminEmails: invite.platformAdminEmails,
          productIsPlatformAdmin: product?.isPlatformAdmin ?? null,
        });
        if (!allowed) return null;

        const db = getDb();
        const existing = await db
          .select({ id: authUsers.id, email: authUsers.email })
          .from(authUsers)
          .where(eq(authUsers.email, email))
          .limit(1);

        let authUserId = existing[0]?.id;
        if (!authUserId) {
          const [created] = await db
            .insert(authUsers)
            .values({
              email,
              emailVerified: new Date(),
            })
            .returning({ id: authUsers.id, email: authUsers.email });
          if (!created) return null;
          authUserId = created.id;
        }

        await ensureProductUserLinked(
          db,
          { authUserId, email },
          { ...invite, inviteOnly: false },
        );

        return { id: authUserId, email };
      },
    }),
  ];
}

function buildAdapter(): NextAuthConfig['adapter'] {
  if (!isAuthConfigured()) return undefined;
  return DrizzleAdapter(getDb(), {
    usersTable: authUsers,
    accountsTable: authAccounts,
    sessionsTable: authSessions,
    verificationTokensTable: authVerificationTokens,
  });
}

const authConfig = {
  secret: authSecretForInit(),
  trustHost: true,
  adapter: buildAdapter(),
  // JWT required for Credentials (platform-admin password). Adapter still stores users.
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
    verifyRequest: '/verify',
    error: '/login',
  },
  providers: buildProviders(),
  callbacks: {
    async signIn({ user, account }) {
      if (!isAuthConfigured()) return false;
      const email = user.email;
      if (!email) return false;
      if (account?.provider === ADMIN_CREDENTIALS_PROVIDER_ID) {
        return true;
      }
      return canEmailSignIn(getDb(), email, inviteOptionsFromEnv());
    },
    async jwt({ token, user }) {
      const authUserId = user?.id ?? token.sub;
      if (user?.email) {
        token.email = user.email;
      }
      if (!authUserId || !isAuthConfigured()) {
        return token;
      }
      token.sub = authUserId;
      try {
        const product = await findProductUserByAuthUserId(getDb(), authUserId);
        if (product) {
          token.productUserId = product.id;
          token.isPlatformAdmin = product.isPlatformAdmin;
        }
      } catch {
        // Token still valid; product link may lag.
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        if (typeof token.email === 'string') {
          session.user.email = token.email;
        }
        if (typeof token.productUserId === 'string') {
          session.productUserId = token.productUserId;
        }
        if (typeof token.isPlatformAdmin === 'boolean') {
          session.isPlatformAdmin = token.isPlatformAdmin;
        }
      }
      return session;
    },
    async redirect({ url, baseUrl }) {
      // Same-origin only — relative paths and absolute URLs on this host.
      if (url.startsWith('/')) {
        const pathOnly = /^[^?#]*/.exec(url)?.[0] ?? url;
        const safe = safeNext(pathOnly);
        if (!safe) return baseUrl;
        const suffix = url.slice(pathOnly.length);
        return `${baseUrl}${safe}${suffix}`;
      }
      try {
        const parsed = new URL(url);
        const base = new URL(baseUrl);
        if (parsed.origin !== base.origin) return baseUrl;
        const safe = safeNext(parsed.pathname);
        if (!safe) return baseUrl;
        return `${base.origin}${safe}${parsed.search}${parsed.hash}`;
      } catch {
        return baseUrl;
      }
    },
  },
  events: {
    async createUser({ user }) {
      if (!isAuthConfigured() || !user.id || !user.email) return;
      const linked = await ensureProductUserLinked(
        getDb(),
        { authUserId: user.id, email: user.email },
        inviteOptionsFromEnv(),
      );
      if (linked.ok && linked.created) {
        try {
          const env = getEnv();
          const mailer = createMailer({
            resendApiKey: env.RESEND_API_KEY,
            emailFrom: env.EMAIL_FROM,
            emailReplyTo: env.EMAIL_REPLY_TO || undefined,
          });
          await sendWelcomeEmail({
            db: getDb(),
            mailer,
            pepper: env.HASH_PEPPER,
            email: user.email,
            appOrigin: env.NEXT_PUBLIC_APP_URL,
          });
        } catch {
          // Never block account creation on welcome email failure.
        }
      }
    },
    async signIn({ user }) {
      if (!isAuthConfigured() || !user.id || !user.email) return;
      await ensureProductUserLinked(
        getDb(),
        { authUserId: user.id, email: user.email },
        inviteOptionsFromEnv(),
      );
    },
  },
} satisfies NextAuthConfig;

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

export { isAuthConfigured } from '@/src/server/auth-configured';
