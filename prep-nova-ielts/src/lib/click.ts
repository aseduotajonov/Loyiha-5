import { createHash, timingSafeEqual } from "node:crypto";
import { PaymentStatus } from "@prisma/client";
import { grantPaidPeriod } from "@/lib/local-payments";
import { prisma } from "@/lib/prisma";

/**
 * Click SHOP API (docs.click.uz). Click calls Prepare (action=0) and Complete (action=1)
 * on /api/payments/click with form-encoded fields signed by an MD5 sign_string.
 */
const ERROR = {
  success: [0, "Success"],
  signFailed: [-1, "SIGN CHECK FAILED!"],
  badAmount: [-2, "Incorrect parameter amount"],
  actionNotFound: [-3, "Action not found"],
  alreadyPaid: [-4, "Already paid"],
  orderNotFound: [-5, "User does not exist"],
  transactionNotFound: [-6, "Transaction does not exist"],
  updateFailed: [-7, "Failed to update user"],
  badRequest: [-8, "Error in request from click"],
  cancelled: [-9, "Transaction cancelled"],
} as const;

type ClickFields = Record<string, string>;

function md5(value: string) {
  return createHash("md5").update(value).digest("hex");
}

function verifySign(fields: ClickFields, withPrepareId: boolean) {
  const secret = process.env.CLICK_SECRET_KEY ?? "";
  const parts = [
    fields.click_trans_id,
    fields.service_id,
    secret,
    fields.merchant_trans_id,
    ...(withPrepareId ? [fields.merchant_prepare_id] : []),
    fields.amount,
    fields.action,
    fields.sign_time,
  ];
  const expected = Buffer.from(md5(parts.map((part) => part ?? "").join("")));
  const received = Buffer.from((fields.sign_string ?? "").toLowerCase());
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

function reply(
  fields: ClickFields,
  error: readonly [number, string],
  extra: Record<string, unknown> = {},
) {
  return {
    click_trans_id:
      Number(fields.click_trans_id) || fields.click_trans_id || null,
    merchant_trans_id: fields.merchant_trans_id ?? null,
    ...extra,
    error: error[0],
    error_note: error[1],
  };
}

function amountInTiyin(value: string | undefined) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : NaN;
}

export async function handleClickRequest(fields: ClickFields) {
  const required = [
    "click_trans_id",
    "service_id",
    "merchant_trans_id",
    "amount",
    "action",
    "sign_time",
    "sign_string",
  ];
  if (required.some((name) => !fields[name]))
    return reply(fields, ERROR.badRequest);
  if (fields.service_id !== process.env.CLICK_SERVICE_ID)
    return reply(fields, ERROR.badRequest);

  if (fields.action === "0") return prepare(fields);
  if (fields.action === "1") return complete(fields);
  return reply(fields, ERROR.actionNotFound);
}

async function prepare(fields: ClickFields) {
  if (!verifySign(fields, false)) return reply(fields, ERROR.signFailed);

  const payment = await prisma.payment.findUnique({
    where: { id: fields.merchant_trans_id },
  });
  if (!payment || payment.provider !== "click")
    return reply(fields, ERROR.orderNotFound);
  if (payment.status === PaymentStatus.PAID)
    return reply(fields, ERROR.alreadyPaid);
  if (payment.status !== PaymentStatus.PENDING)
    return reply(fields, ERROR.cancelled);
  if (amountInTiyin(fields.amount) !== payment.amountCents)
    return reply(fields, ERROR.badAmount);

  const transaction = await prisma.providerTransaction.upsert({
    where: {
      provider_externalId: {
        provider: "click",
        externalId: fields.click_trans_id,
      },
    },
    update: {},
    create: {
      provider: "click",
      externalId: fields.click_trans_id,
      paymentId: payment.id,
      amount: payment.amountCents,
      state: 1,
    },
  });
  if (transaction.paymentId !== payment.id)
    return reply(fields, ERROR.badRequest);

  return reply(fields, ERROR.success, { merchant_prepare_id: transaction.seq });
}

async function complete(fields: ClickFields) {
  if (!fields.merchant_prepare_id) return reply(fields, ERROR.badRequest);
  if (!verifySign(fields, true)) return reply(fields, ERROR.signFailed);

  const transaction = await prisma.providerTransaction.findUnique({
    where: {
      provider_externalId: {
        provider: "click",
        externalId: fields.click_trans_id,
      },
    },
    include: { payment: true },
  });
  if (!transaction || String(transaction.seq) !== fields.merchant_prepare_id) {
    return reply(fields, ERROR.transactionNotFound);
  }
  if (transaction.paymentId !== fields.merchant_trans_id)
    return reply(fields, ERROR.orderNotFound);

  if (
    transaction.state === 2 ||
    transaction.payment.status === PaymentStatus.PAID
  ) {
    return reply(fields, ERROR.alreadyPaid, {
      merchant_confirm_id: transaction.seq,
    });
  }
  if (transaction.state < 0) return reply(fields, ERROR.cancelled);
  if (amountInTiyin(fields.amount) !== transaction.amount)
    return reply(fields, ERROR.badAmount);

  // A negative "error" from Click means the payment failed on their side.
  if (Number(fields.error ?? 0) < 0) {
    await prisma.$transaction([
      prisma.providerTransaction.update({
        where: { id: transaction.id },
        data: {
          state: -1,
          cancelTime: new Date(),
          reason: Number(fields.error),
        },
      }),
      prisma.payment.update({
        where: { id: transaction.paymentId },
        data: {
          status: PaymentStatus.FAILED,
          failureMessage: `Click: ${fields.error_note || fields.error}`.slice(
            0,
            500,
          ),
        },
      }),
    ]);
    return reply(fields, ERROR.cancelled);
  }

  try {
    await prisma.$transaction(async (tx) => {
      await grantPaidPeriod(tx, transaction.paymentId);
      await tx.providerTransaction.update({
        where: { id: transaction.id },
        data: { state: 2, performTime: new Date() },
      });
    });
  } catch (error) {
    console.error("Click completion failed", error);
    return reply(fields, ERROR.updateFailed);
  }

  return reply(fields, ERROR.success, { merchant_confirm_id: transaction.seq });
}
