import { createApiFetch, createJsonRequest, normalizeClientOpts, withQuery } from "../utils/request";
import type { Mailbox, MailPage, MailRef, Message, Outgoing } from "../../ui/mail/types";

// webmail_v1: keep both tenant and mailbox identity on every UID-based operation.
export function mailApi(restaurant: number, account?: string) {
  const request = createJsonRequest(createApiFetch(normalizeClientOpts({ baseUrl: "", timeoutMs: 125_000 })));
  const url = (op: string, params: Record<string, string | number> = {}) =>
    withQuery(`/api/admin/webmail/${op}`, { restaurant, account, ...params });
  async function call<T>(path: string, payload?: object, signal?: AbortSignal): Promise<T> {
    const headers = new Headers({ "X-Webmail": "1", "X-Correlation-Id": crypto.randomUUID() });
    const multipart = payload instanceof FormData;
    if (payload && !multipart) headers.set("Content-Type", "application/json");
    const response = await request<(T & { success: true }) | { success: false; message?: string } | null>(path, {
      method: payload ? "POST" : "GET",
      cache: "no-store",
      signal,
      headers,
      body: multipart ? payload : JSON.stringify(payload),
    });
    // HTTP 200 alone does not confirm an SMTP delivery or a saved draft.
    if (response?.success !== true) {
      throw new Error(response?.message || "No se pudo confirmar la operación. Comprueba el buzón antes de repetirla.");
    }
    return response;
  }
  return {
    identity: (signal: AbortSignal) => call<Pick<Mailbox, "account" | "from">>(url("account"), undefined, signal),
    folders: (signal: AbortSignal) => call<Mailbox>(url("folders"), undefined, signal),
    list: (folder: string, query: string, filter: string, page: number, signal: AbortSignal) =>
      call<MailPage>(url("list"), { folder, query, filter, page }, signal),
    message: async (ref: MailRef, signal: AbortSignal) =>
      (await call<{ message: Message }>(url("message", ref), undefined, signal)).message,
    attachment: (ref: MailRef, index: number) => url("attachment", { ...ref, index }),
    stream: (folder: string) => url("stream", { folder }),
    action: (folder: string, validity: number, uids: number[], action: string, target?: string) =>
      call(url("action"), { folder, validity, uids, action, target }),
    generate: async (source: MailRef, instruction: string, previous: string, signal: AbortSignal) =>
      (await call<{ draft: string }>(url("ai"), { source, instruction, previous }, signal)).draft,
    submit: (id: string, { files, ...fields }: Outgoing, draft: boolean, source?: MailRef, replace?: MailRef) => {
      const body = new FormData();
      body.set("message", JSON.stringify({ ...fields, id, draft, source, replace }));
      for (const file of files) body.append("files", file);
      return call<{ uid: number; validity: number; warning: string }>(url("send"), body);
    },
  };
}
