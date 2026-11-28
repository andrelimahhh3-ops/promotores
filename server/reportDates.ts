import { TRPCError } from "@trpc/server";

const SAO_PAULO = "America/Sao_Paulo";
const DAY_MS = 24 * 60 * 60 * 1000;
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SAO_PAULO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function localDateAt(timestamp: number): string {
  const parts = dateFormatter.formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function parseCalendarDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe datas válidas para o período." });
  const [, yearText, monthText, dayText] = match;
  const date = new Date(0);
  date.setUTCFullYear(Number(yearText), Number(monthText) - 1, Number(dayText));
  date.setUTCHours(0, 0, 0, 0);
  if (date.toISOString().slice(0, 10) !== value) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Informe datas válidas para o período." });
  }
  return date;
}

/** Return the first instant whose São Paulo calendar date equals `value`. */
function firstInstantOfLocalDate(value: string): Date {
  const calendarDate = parseCalendarDate(value);
  if (!calendarDate) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe datas válidas para o período." });
  const anchor = calendarDate.getTime();
  let low = anchor - DAY_MS * 2;
  let high = anchor + DAY_MS * 2;
  if (localDateAt(low) >= value || localDateAt(high) < value) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Informe uma data válida para o fuso de São Paulo." });
  }
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (localDateAt(middle) >= value) high = middle;
    else low = middle + 1;
  }
  if (localDateAt(low) !== value) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Informe uma data válida para o fuso de São Paulo." });
  }
  return new Date(low);
}

function nextCalendarDate(value: string): string {
  const date = parseCalendarDate(value);
  if (!date) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe datas válidas para o período." });
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function reportDateBounds(filter: { from?: string; to?: string }) {
  const from = filter.from ? firstInstantOfLocalDate(filter.from) : undefined;
  const to = filter.to
    ? new Date(firstInstantOfLocalDate(nextCalendarDate(filter.to)).getTime() - 1)
    : undefined;
  if (from && to && from > to) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "A data inicial deve ser anterior ou igual à data final." });
  }
  return { from, to };
}
