import type { DefaultSession } from 'next-auth';
import type { DefaultJWT } from 'next-auth/jwt';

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

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    productUserId?: string;
    isPlatformAdmin?: boolean;
  }
}
