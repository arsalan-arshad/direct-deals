import type { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface Session {
    /** Product `users.id` when linked. */
    productUserId?: string;
    isPlatformAdmin?: boolean;
    user: DefaultSession['user'] & {
      id?: string;
    };
  }
}
