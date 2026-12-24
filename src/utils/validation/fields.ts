/**
 * zod (v4) field checks for forms, built on the shared rules in ./patterns.ts.
 *
 * Identical in IrisFrontend/src/lib/validation/fields.ts and
 * mobileapp/AppIris/src/utils/validation/fields.ts (checked by
 * Irisbackend/scripts/check-validation-sync.mjs).
 *
 * These only CHECK values — they never transform them — so a form's input and
 * output types stay plain strings. The API normalises what it stores (mobile →
 * 10 digits, PAN/IFSC/GSTIN → upper case, …) with the same rules.
 *
 * Every builder takes `{ optional: true }` to also accept an empty value.
 */
import { z } from "zod";
import {
  LIMITS, MESSAGES,
  amountProblem, isAadhaar, isBankAccount, isEmail, isEsic, isGstin, isIfsc, isMobile, isPan, isPersonName,
  isPf, isPincode, isUan, isValidDob, passwordProblem,
} from "./patterns";

type Opts = { optional?: boolean };

const blank = (v: string) => v.trim() === "";

/** A string checked by `test`; blank is "required" unless optional. */
function checked(test: (v: string) => boolean, message: string, opts: Opts = {}) {
  return z.string().superRefine((v, ctx) => {
    if (blank(v)) {
      if (!opts.optional) ctx.addIssue({ code: "custom", message: MESSAGES.required });
      return;
    }
    if (!test(v)) ctx.addIssue({ code: "custom", message });
  });
}

export const mobile = (opts?: Opts) => checked(isMobile, MESSAGES.mobile, opts);
export const email = (opts?: Opts) => checked(isEmail, MESSAGES.email, opts);
export const personName = (opts?: Opts) => checked(isPersonName, MESSAGES.personName, opts);
export const orgName = (opts?: Opts) =>
  checked(
    (v) => v.trim().length >= LIMITS.orgName.min && v.trim().length <= LIMITS.orgName.max,
    MESSAGES.orgName,
    opts,
  );
export const pincode = (opts?: Opts) => checked(isPincode, MESSAGES.pincode, opts);
export const pan = (opts?: Opts) => checked(isPan, MESSAGES.pan, opts);
export const aadhaar = (opts?: Opts) => checked(isAadhaar, MESSAGES.aadhaar, opts);
export const ifsc = (opts?: Opts) => checked(isIfsc, MESSAGES.ifsc, opts);
export const bankAccount = (opts?: Opts) => checked(isBankAccount, MESSAGES.bankAccount, opts);
export const uan = (opts?: Opts) => checked(isUan, MESSAGES.uan, opts);
export const esic = (opts?: Opts) => checked(isEsic, MESSAGES.esic, opts);
export const pf = (opts?: Opts) => checked(isPf, MESSAGES.pf, opts);
export const gstin = (opts?: Opts) => checked(isGstin, MESSAGES.gstin, opts);

/** Free text: at most `max` characters; at least `min` when given (blank = required). */
export function text(max: number, min = 0) {
  return z.string().superRefine((v, ctx) => {
    const t = v.trim();
    if (min > 0 && t.length === 0) ctx.addIssue({ code: "custom", message: MESSAGES.required });
    else if (t.length < min) ctx.addIssue({ code: "custom", message: MESSAGES.minChars(min) });
    else if (t.length > max) ctx.addIssue({ code: "custom", message: MESSAGES.maxChars(max) });
  });
}

/** Reason / remark that must say something: 3–500 by default. */
export const reason = (min: number = LIMITS.reason.min, max: number = LIMITS.reason.max) => text(max, min);

/** Amount typed into a text/number field (string form value). */
export function amount(opts: Opts & { allowZero?: boolean } = {}) {
  return z.string().superRefine((v, ctx) => {
    if (blank(v)) {
      if (!opts.optional) ctx.addIssue({ code: "custom", message: MESSAGES.amount });
      return;
    }
    const problem = amountProblem(Number(v), opts);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });
}

/** Amount held as a number in the form (e.g. `valueAsNumber`). */
export function amountNumber(opts: { allowZero?: boolean } = {}) {
  return z.number({ error: MESSAGES.amount }).superRefine((n, ctx) => {
    const problem = amountProblem(n, opts);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });
}

/** Password being set or changed (never used for login). */
export const newPassword = () =>
  z.string().superRefine((v, ctx) => {
    const problem = passwordProblem(v);
    if (problem) ctx.addIssue({ code: "custom", message: problem });
  });

/** Date of birth as "YYYY-MM-DD". */
export const dateOfBirth = (opts?: Opts) => checked((v) => isValidDob(new Date(v)), MESSAGES.dob, opts);

/**
 * Object-level check: `endKey` is not before `startKey` (date strings or Dates;
 * skipped when either is empty). Use with `.superRefine(endNotBefore("from", "to"))`.
 */
export function endNotBefore<K extends string>(startKey: K, endKey: K) {
  return (obj: Partial<Record<K, unknown>>, ctx: z.RefinementCtx) => {
    const start = obj[startKey];
    const end = obj[endKey];
    if (!start || !end) return;
    const s = new Date(start as string | Date);
    const e = new Date(end as string | Date);
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e < s) {
      ctx.addIssue({ code: "custom", message: MESSAGES.dateRange, path: [endKey] });
    }
  };
}

export { LIMITS, MESSAGES };
