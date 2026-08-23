import { NextResponse } from "next/server";
import type { BooleanEntitlement } from "@/constants/billing";
import { assertEntitlement, PlanAccessError } from "@/lib/subscription";

export async function getPlanAccessDenial(userId: string, entitlement: BooleanEntitlement) {
  try {
    await assertEntitlement(userId, entitlement);
    return null;
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }
    throw error;
  }
}
