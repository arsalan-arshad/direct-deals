/**
 * Auth.js v5 (next-auth) — magic-link sign-in for creators / agency members.
 * Open self sign-up by default; optional AUTH_INVITE_ONLY for closed pilots.
 * Fail closed when AUTH_SECRET / DATABASE_URL missing.
 */
import { DrizzleAdapter } from '@auth/drizzle-adapter';
import NextAuth from 'next-auth';
import type { NextAuthConfig } from 'next-auth';
import Resend from 'next-auth/providers/resend';

import { getDb } from '@/src/db/client';
import {
  authAccounts,
  authSessions,
  authUsers,
  authVerificationTokens,
} from '@/src/db/schema';
import {
  canEmailSignIn,
  ensureProductUserLinked,
  findProductUserByAuthUserId,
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

/** Magic-link lifetime (docs/EMAILS.md `{expiryMinutes}`). */
export const MAGIC_LINK_MAX_AGE_SECONDS = 30 * 60;

function inviteOptionsFromEnv() {
  const env = getEnv();
  const adminEmails = [
    env.PLATFORM_ADMIN_EMAILS,
    env.ADMIN_EMAILS,
  ]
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
          throw new Error('Failed to send magic link');
        }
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
  session: {
    strategy: isAuthConfigured() ? 'database' : 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
    verifyRequest: '/verify',
    error: '/login',
  },
  providers: buildProviders(),
  callbacks: {
    async signIn({ user }) {
      if (!isAuthConfigured()) return false;
      const email = user.email;
      if (!email) return false;
      return canEmailSignIn(getDb(), email, inviteOptionsFromEnv());
    },
    async session({ session, user }) {
      if (session.user && user?.id) {
        session.user.id = user.id;
        try {
          const product = await findProductUserByAuthUserId(getDb(), user.id);
          if (product) {
            session.productUserId = product.id;
            session.isPlatformAdmin = product.isPlatformAdmin;
          }
        } catch {
          // Session still valid for Auth.js user; product link may lag.
        }
      }
      return session;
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
