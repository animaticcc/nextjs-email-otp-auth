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
        if (
          !emailCode ||
          emailCode.attempts >= 5 ||
          emailCode.expiresAt < new Date()
        ) {
          return null;
        }

        const isValid = await bcrypt.compare(code, emailCode.code);
        if (!isValid) {
          await prisma.emailCode.update({
            where: { email },
            data: { attempts: { increment: 1 } },
          });
          return null;
        }

        const user = await prisma.user.upsert({
          where: { email },
          update: {},
          create: { email },
          select: { id: true, email: true, role: true },
        });

        await prisma.emailCode.delete({ where: { id: emailCode.id } });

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
    async session({ session, token }) {
      const email = session.user?.email;
      if (!email) return session;

      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, role: true },
      });

      if (user) {
        session.user.id = user.id;
        session.user.role = user.role;
      } else if (token.id) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
