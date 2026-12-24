/**
 * Put a 422's `fieldErrors` from the API under the matching form fields and
 * return the message to toast. `fields` lists the form's field names (dotted
 * paths such as "contacts.0.phone" work); `rename` maps API names to form
 * names when they differ. Errors for fields the form doesn't show stay in the
 * returned message.
 *
 *   catch (e) { toast.error(applyServerErrors(e, setError, ['phone'], 'Could not save')); }
 */
type SetError = (name: never, error: { type: string; message: string }, opts?: { shouldFocus: boolean }) => void;

function prettyField(path: string): string {
  const last = path.split('.').filter(p => !/^\d+$/.test(p)).pop() ?? path;
  return last.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
}

export function applyServerErrors(
  err: any,
  setError: SetError,
  fields: readonly string[],
  fallback: string,
  rename: Record<string, string> = {},
): string {
  const body = err?.response?.data;
  const message: string = body?.error?.message ?? body?.message ?? err?.message ?? fallback;
  const fieldErrors: Record<string, string[]> | undefined = body?.error?.details?.fieldErrors;
  if (body?.error?.code !== 'VALIDATION_ERROR' || !fieldErrors) return message;

  const known = new Set(fields);
  const apiNames = Object.keys(fieldErrors);
  const leftover: string[] = [];
  let placed = 0;
  for (const apiName of apiNames) {
    const msgs = fieldErrors[apiName];
    if (!msgs?.length) continue;
    // "contacts" also carries the messages of "contacts.0.phone"; use the precise one.
    if (apiNames.some(k => k.startsWith(`${apiName}.`))) continue;
    const name = rename[apiName] ?? apiName;
    if (known.has(name)) {
      (setError as unknown as (n: string, e: { type: string; message: string }, o?: { shouldFocus: boolean }) => void)(
        name,
        { type: 'server', message: msgs[0] },
        { shouldFocus: placed === 0 },
      );
      placed++;
    } else {
      leftover.push(`${prettyField(apiName)}: ${msgs[0]}`);
    }
  }
  if (leftover.length) return leftover.join('\n');
  if (placed) return 'Please fix the highlighted fields';
  return body?.error?.details?.formErrors?.[0] ?? message;
}

/** Same, for plain-state forms: collects the messages into an object instead. */
export function collectServerErrors(err: any, fields: readonly string[], fallback: string) {
  const found: Record<string, string> = {};
  const message = applyServerErrors(
    err,
    ((name: string, e: { message: string }) => {
      found[name] = e.message;
    }) as never,
    fields,
    fallback,
  );
  return { found, message };
}
