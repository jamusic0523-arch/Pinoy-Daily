import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api";

const schema = z.object({
  title: z.string().trim().min(1).max(80),
  type: z.enum(["CAPITAL", "INCOME", "EXPENSE"]),
  amount: z.number().positive(),
  note: z.string().max(200).optional().default(""),
});

export async function GET() {
  try {
    const user = await requireUser();
    const entries = await prisma.businessEntry.findMany({
      where: { userId: user.id },
      orderBy: { date: "desc" },
      take: 200,
    });

    return NextResponse.json({ entries });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = schema.parse(await request.json());

    const entry = await prisma.businessEntry.create({
      data: {
        userId: user.id,
        title: body.title,
        type: body.type,
        amount: body.amount,
        note: body.note,
      },
    });

    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error);
  }
}
