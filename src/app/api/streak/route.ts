import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api";

const importSchema = z.object({
  streak: z.number().int().min(1).max(100000).default(1),
  lastOpen: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
});

function getManilaDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function getDayDifference(today: string, previous: string) {
  const todayUTC = Date.parse(`${today}T00:00:00Z`);
  const previousUTC = Date.parse(`${previous}T00:00:00Z`);

  if (!Number.isFinite(todayUTC) || !Number.isFinite(previousUTC)) {
    return null;
  }

  return Math.floor((todayUTC - previousUTC) / 86400000);
}

function calculateStreak(currentStreak: number, lastOpen: string | null, today: string) {
  if (!lastOpen) return 1;

  const diffDays = getDayDifference(today, lastOpen);

  if (diffDays === null || diffDays < 0 || diffDays >= 6) {
    return 1;
  }

  if (diffDays === 1) {
    return currentStreak + 1;
  }

  return currentStreak;
}

export async function GET() {
  try {
    const user = await requireUser();

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        streak: true,
        streakLastOpen: true,
      },
    });

    if (!account) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      streak: Math.max(1, account.streak),
      streakLastOpen: account.streakLastOpen,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = importSchema.parse(await request.json());
    const today = getManilaDateKey(new Date());

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await prisma.$transaction(
          async (tx) => {
            const account = await tx.user.findUnique({
              where: { id: user.id },
              select: {
                streak: true,
                streakLastOpen: true,
              },
            });

            if (!account) {
              throw new Error("User not found");
            }

            let streak: number;

            if (!account.streakLastOpen) {
              // One-time import from this user's previous browser storage.
              streak = calculateStreak(body.streak, body.lastOpen, today);
            } else {
              // Once initialized, the account database is authoritative.
              streak = calculateStreak(
                Math.max(1, account.streak),
                account.streakLastOpen,
                today,
              );
            }

            return tx.user.update({
              where: { id: user.id },
              data: {
                streak,
                streakLastOpen: today,
              },
              select: {
                streak: true,
                streakLastOpen: true,
              },
            });
          },
          { isolationLevel: "Serializable" },
        );

        return NextResponse.json({
          streak: result.streak,
          streakLastOpen: result.streakLastOpen,
          fireOn: true,
        });
      } catch (error) {
        const code = (error as { code?: string }).code;

        if (code === "P2034" && attempt < 2) {
          continue;
        }

        throw error;
      }
    }

    throw new Error("Unable to update streak");
  } catch (error) {
    return handleApiError(error);
  }
}
