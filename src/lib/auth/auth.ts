import bcrypt from "bcrypt";
import CredentialsProvider from "next-auth/providers/credentials";
import type { AuthOptions } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authSchema } from "@/lib/auth/schemas";

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        code: { label: "Code", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials) return null;

        const parsed = authSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, code } = parsed.data;

        const emailCode = await prisma.emailCode.findUnique({
          where: { email },
        });
        if (!emailCode) return null;

        const updated = await prisma.emailCode.updateMany({
          where: {
            id: emailCode.id,
            attempts: { lt: 5 },
            expiresAt: { gt: new Date() },
          },
          data: { attempts: { increment: 1 } },
        });
        if (updated.count === 0) return null;

        const isValid = await bcrypt.compare(code, emailCode.code);
        if (!isValid) return null;

        const user = await prisma.user.upsert({
          where: { email },
          update: {},
          create: { email },
          select: { id: true, email: true, role: true },
        });

        await prisma.emailCode.deleteMany({ where: { id: emailCode.id } });

        return user;
      },
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session }) {
      const email = session.user?.email;
      if (!email) return session;

      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, role: true },
      });

      if (user) {
        session.user.id = user.id;
        session.user.role = user.role;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
