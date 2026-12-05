import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api";

const addSchema = z.object({
  amount: z.number().finite().positive().max(1000000000000),
});

const editSchema = z.object({
  amount: z.number().finite().min(0).max(1000000000000),
});

export async function GET() {
  try {
    const user = await requireUser();

    const account = await prisma.user.findUnique({
      where: { id: user.id },
      select: { totalMoney: true },
    });

    if (!account) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    return NextResponse.json({ totalMoney: account.totalMoney });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = addSchema.parse(await request.json());

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { totalMoney: { increment: body.amount } },
      select: { totalMoney: true },
    });

    return NextResponse.json({ totalMoney: updated.totalMoney });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = editSchema.parse(await request.json());

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { totalMoney: body.amount },
      select: { totalMoney: true },
    });

    return NextResponse.json({ totalMoney: updated.totalMoney });
  } catch (error) {
    return handleApiError(error);
  }
}