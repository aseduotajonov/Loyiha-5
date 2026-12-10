import { NextResponse } from "next/server";
import { sendOperatorAlert } from "@/lib/alerts";
import { handleClickRequest } from "@/lib/click";
import { isClickConfigured } from "@/lib/local-payments";

export const runtime = "nodejs";

/** Click Prepare/Complete callbacks (form-encoded). */
export async function POST(request: Request) {
  if (!isClickConfigured()) {
    return NextResponse.json({
      error: -8,
      error_note: "Click is not configured",
    });
  }

  const fields: Record<string, string> = {};
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      for (const [key, value] of Object.entries(body))
        fields[key] = String(value ?? "");
    } else {
      const form = await request.formData();
      for (const [key, value] of form.entries()) {
        if (typeof value === "string") fields[key] = value;
      }
    }
  } catch {
    return NextResponse.json({
      error: -8,
      error_note: "Error in request from click",
    });
  }

  try {
    return NextResponse.json(await handleClickRequest(fields));
  } catch (error) {
    await sendOperatorAlert("Click callback failed", {
      action: fields.action,
      message: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json({
      click_trans_id: fields.click_trans_id ?? null,
      merchant_trans_id: fields.merchant_trans_id ?? null,
      error: -7,
      error_note: "Failed to update user",
    });
  }
}
