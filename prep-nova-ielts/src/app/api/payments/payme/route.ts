import { NextResponse } from "next/server";
import { sendOperatorAlert } from "@/lib/alerts";
import { handlePaymeMethod, isPaymeAuthorized, PaymeError } from "@/lib/payme";

export const runtime = "nodejs";

type RpcRequest = { id?: unknown; method?: unknown; params?: unknown };

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RpcRequest | null;
  const id = body?.id ?? null;

  if (!isPaymeAuthorized(request.headers.get("authorization"))) {
    return rpcError(
      id,
      new PaymeError(-32504, {
        ru: "Недостаточно привилегий",
        uz: "Ruxsat yetarli emas",
        en: "Insufficient privileges",
      }),
    );
  }

  if (
    !body ||
    typeof body.method !== "string" ||
    typeof body.params !== "object" ||
    !body.params
  ) {
    return rpcError(
      id,
      new PaymeError(-32700, {
        ru: "Ошибка разбора JSON",
        uz: "JSON xatosi",
        en: "Parse error",
      }),
    );
  }

  try {
    const result = await handlePaymeMethod(
      body.method,
      body.params as Record<string, unknown>,
    );
    return NextResponse.json({ jsonrpc: "2.0", id, result });
  } catch (error) {
    if (error instanceof PaymeError) return rpcError(id, error);
    await sendOperatorAlert("Payme callback failed", {
      method: body.method,
      message: error instanceof Error ? error.message : String(error),
    });
    return rpcError(
      id,
      new PaymeError(-32400, {
        ru: "Системная ошибка",
        uz: "Tizim xatosi",
        en: "System error",
      }),
    );
  }
}

function rpcError(id: unknown, error: PaymeError) {
  return NextResponse.json({
    jsonrpc: "2.0",
    id,
    error: {
      code: error.code,
      message: error.text,
      ...(error.data ? { data: error.data } : {}),
    },
  });
}
