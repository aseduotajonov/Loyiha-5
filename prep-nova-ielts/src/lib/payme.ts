import { timingSafeEqual } from "node:crypto";
import { PaymentStatus, type ProviderTransaction } from "@prisma/client";
import { grantPaidPeriod, revokePaidPeriod } from "@/lib/local-payments";
import { prisma } from "@/lib/prisma";

/**
 * Payme Merchant API (JSON-RPC 2.0) as described at developer.help.paycom.uz.
 * Payme calls POST /api/payments/payme; every answer is HTTP 200 with result or error.
 */
const TRANSACTION_TIMEOUT_MS = 12 * 60 * 60 * 1000;

const STATE_CREATED = 1;
const STATE_PERFORMED = 2;
const STATE_CANCELLED = -1;
const STATE_CANCELLED_AFTER_PERFORM = -2;
const REASON_TIMEOUT = 4;

type Message = { ru: string; uz: string; en: string };

export class PaymeError extends Error {
  constructor(
    public readonly code: number,
    public readonly text: Message,
    public readonly data?: string,
  ) {
    super(text.en);
  }
}

const errors = {
  auth: () =>
    new PaymeError(-32504, {
      ru: "Недостаточно привилегий",
      uz: "Ruxsat yetarli emas",
      en: "Insufficient privileges",
    }),
  method: () =>
    new PaymeError(-32601, {
      ru: "Метод не найден",
      uz: "Metod topilmadi",
      en: "Method not found",
    }),
  invalidRequest: () =>
    new PaymeError(-32600, {
      ru: "Неверный запрос",
      uz: "Noto'g'ri so'rov",
      en: "Invalid request",
    }),
  amount: () =>
    new PaymeError(-31001, {
      ru: "Неверная сумма",
      uz: "Noto'g'ri summa",
      en: "Incorrect amount",
    }),
  orderNotFound: () =>
    new PaymeError(
      -31050,
      {
        ru: "Заказ не найден",
        uz: "Buyurtma topilmadi",
        en: "Order not found",
      },
      "order_id",
    ),
  orderUnavailable: () =>
    new PaymeError(
      -31051,
      {
        ru: "Заказ уже оплачен или ожидает оплаты",
        uz: "Buyurtma allaqachon to'langan yoki to'lov kutilmoqda",
        en: "Order is already paid or awaiting payment",
      },
      "order_id",
    ),
  transactionNotFound: () =>
    new PaymeError(-31003, {
      ru: "Транзакция не найдена",
      uz: "Tranzaksiya topilmadi",
      en: "Transaction not found",
    }),
  cannotPerform: () =>
    new PaymeError(-31008, {
      ru: "Невозможно выполнить операцию",
      uz: "Amalni bajarib bo'lmaydi",
      en: "Unable to perform operation",
    }),
};

export function isPaymeAuthorized(header: string | null) {
  const key = process.env.PAYME_SECRET_KEY;
  if (!key || !header?.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;
  const login = decoded.slice(0, separator);
  const password = Buffer.from(decoded.slice(separator + 1));
  const expected = Buffer.from(key);
  return (
    login === "Paycom" &&
    password.length === expected.length &&
    timingSafeEqual(password, expected)
  );
}

type Params = Record<string, unknown>;

export async function handlePaymeMethod(method: string, params: Params) {
  switch (method) {
    case "CheckPerformTransaction":
      return checkPerformTransaction(params);
    case "CreateTransaction":
      return createTransaction(params);
    case "PerformTransaction":
      return performTransaction(params);
    case "CancelTransaction":
      return cancelTransaction(params);
    case "CheckTransaction":
      return checkTransaction(params);
    case "GetStatement":
      return getStatement(params);
    case "ChangePassword":
      // The key lives in environment variables; it must be rotated by redeploying.
      throw errors.auth();
    default:
      throw errors.method();
  }
}

function orderIdOf(params: Params) {
  const account = params.account as { order_id?: unknown } | undefined;
  return typeof account?.order_id === "string" ? account.order_id : null;
}

function numberParam(params: Params, name: string) {
  const value = params[name];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw errors.invalidRequest();
  return value;
}

function stringParam(params: Params, name: string) {
  const value = params[name];
  if (typeof value !== "string" || !value) throw errors.invalidRequest();
  return value;
}

async function validateOrder(params: Params) {
  const orderId = orderIdOf(params);
  if (!orderId) throw errors.orderNotFound();
  const amount = numberParam(params, "amount");
  const payment = await prisma.payment.findUnique({ where: { id: orderId } });
  if (!payment || payment.provider !== "payme") throw errors.orderNotFound();
  if (payment.amountCents !== amount) throw errors.amount();
  if (payment.status !== PaymentStatus.PENDING) throw errors.orderUnavailable();
  return payment;
}

async function checkPerformTransaction(params: Params) {
  const payment = await validateOrder(params);
  const busy = await prisma.providerTransaction.findFirst({
    where: {
      paymentId: payment.id,
      provider: "payme",
      state: { in: [STATE_CREATED, STATE_PERFORMED] },
    },
  });
  if (busy) throw errors.orderUnavailable();
  return { allow: true };
}

async function findTransaction(params: Params) {
  const id = stringParam(params, "id");
  return prisma.providerTransaction.findUnique({
    where: { provider_externalId: { provider: "payme", externalId: id } },
  });
}

function isExpired(transaction: ProviderTransaction) {
  return Date.now() - transaction.createdAt.getTime() > TRANSACTION_TIMEOUT_MS;
}

async function expire(transaction: ProviderTransaction) {
  await prisma.$transaction([
    prisma.providerTransaction.update({
      where: { id: transaction.id },
      data: {
        state: STATE_CANCELLED,
        reason: REASON_TIMEOUT,
        cancelTime: new Date(),
      },
    }),
    prisma.payment.update({
      where: { id: transaction.paymentId },
      data: {
        status: PaymentStatus.FAILED,
        failureMessage: "Payme transaction timed out.",
      },
    }),
  ]);
}

async function createTransaction(params: Params) {
  const existing = await findTransaction(params);
  if (existing) {
    if (existing.state !== STATE_CREATED) throw errors.cannotPerform();
    if (isExpired(existing)) {
      await expire(existing);
      throw errors.cannotPerform();
    }
    return {
      create_time: existing.createdAt.getTime(),
      transaction: existing.id,
      state: existing.state,
    };
  }

  const payment = await validateOrder(params);
  const busy = await prisma.providerTransaction.findFirst({
    where: {
      paymentId: payment.id,
      provider: "payme",
      state: { in: [STATE_CREATED, STATE_PERFORMED] },
    },
  });
  if (busy) throw errors.orderUnavailable();

  const created = await prisma.providerTransaction.create({
    data: {
      provider: "payme",
      externalId: stringParam(params, "id"),
      paymentId: payment.id,
      amount: payment.amountCents,
      state: STATE_CREATED,
      providerTime: BigInt(Math.trunc(numberParam(params, "time"))),
    },
  });
  return {
    create_time: created.createdAt.getTime(),
    transaction: created.id,
    state: created.state,
  };
}

async function performTransaction(params: Params) {
  const transaction = await findTransaction(params);
  if (!transaction) throw errors.transactionNotFound();

  if (transaction.state === STATE_PERFORMED) {
    return {
      transaction: transaction.id,
      perform_time: transaction.performTime?.getTime() ?? 0,
      state: transaction.state,
    };
  }
  if (transaction.state !== STATE_CREATED) throw errors.cannotPerform();
  if (isExpired(transaction)) {
    await expire(transaction);
    throw errors.cannotPerform();
  }

  const performTime = new Date();
  await prisma.$transaction(async (tx) => {
    await grantPaidPeriod(tx, transaction.paymentId);
    await tx.providerTransaction.update({
      where: { id: transaction.id },
      data: { state: STATE_PERFORMED, performTime },
    });
  });
  return {
    transaction: transaction.id,
    perform_time: performTime.getTime(),
    state: STATE_PERFORMED,
  };
}

async function cancelTransaction(params: Params) {
  const transaction = await findTransaction(params);
  if (!transaction) throw errors.transactionNotFound();
  const reason = typeof params.reason === "number" ? params.reason : null;

  if (
    transaction.state === STATE_CANCELLED ||
    transaction.state === STATE_CANCELLED_AFTER_PERFORM
  ) {
    return {
      transaction: transaction.id,
      cancel_time: transaction.cancelTime?.getTime() ?? 0,
      state: transaction.state,
    };
  }

  const cancelTime = new Date();
  const nextState =
    transaction.state === STATE_PERFORMED
      ? STATE_CANCELLED_AFTER_PERFORM
      : STATE_CANCELLED;

  await prisma.$transaction(async (tx) => {
    if (nextState === STATE_CANCELLED_AFTER_PERFORM) {
      await revokePaidPeriod(tx, transaction.paymentId);
    } else {
      await tx.payment.update({
        where: { id: transaction.paymentId },
        data: {
          status: PaymentStatus.FAILED,
          failureMessage: "Payme transaction cancelled.",
        },
      });
    }
    await tx.providerTransaction.update({
      where: { id: transaction.id },
      data: { state: nextState, reason, cancelTime },
    });
  });
  return {
    transaction: transaction.id,
    cancel_time: cancelTime.getTime(),
    state: nextState,
  };
}

async function checkTransaction(params: Params) {
  const transaction = await findTransaction(params);
  if (!transaction) throw errors.transactionNotFound();
  return {
    create_time: transaction.createdAt.getTime(),
    perform_time: transaction.performTime?.getTime() ?? 0,
    cancel_time: transaction.cancelTime?.getTime() ?? 0,
    transaction: transaction.id,
    state: transaction.state,
    reason: transaction.reason,
  };
}

async function getStatement(params: Params) {
  const from = BigInt(Math.trunc(numberParam(params, "from")));
  const to = BigInt(Math.trunc(numberParam(params, "to")));
  const transactions = await prisma.providerTransaction.findMany({
    where: { provider: "payme", providerTime: { gte: from, lte: to } },
    orderBy: { providerTime: "asc" },
  });
  return {
    transactions: transactions.map((transaction) => ({
      id: transaction.externalId,
      time: Number(transaction.providerTime ?? 0),
      amount: transaction.amount,
      account: { order_id: transaction.paymentId },
      create_time: transaction.createdAt.getTime(),
      perform_time: transaction.performTime?.getTime() ?? 0,
      cancel_time: transaction.cancelTime?.getTime() ?? 0,
      transaction: transaction.id,
      state: transaction.state,
      reason: transaction.reason,
    })),
  };
}
