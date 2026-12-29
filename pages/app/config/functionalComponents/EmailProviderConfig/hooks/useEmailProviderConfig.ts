import { useEffect, useMemo, useState } from "react";
import { createClient } from "../../../../../../api/client";
import type { EmailProviderConfig, EmailProviderInput } from "../../../../../../api/types";
import { useToasts } from "../../../../../../ui/feedback/useToasts";

const emptySecrets = { smtpPassword: "", imapPassword: "", gmailAppPassword: "" };
export type MailDraft = EmailProviderConfig & typeof emptySecrets;

function editConfig(config: EmailProviderConfig): MailDraft {
  const draft = { ...config, ...emptySecrets };
  if (!draft.smtpHost && !draft.hasSmtpPassword) {
    draft.smtpHost = "smtp.titan.email";
    draft.smtpPort = 465;
    draft.smtpEncryption = "ssl";
    draft.imapHost ||= "imap.titan.email";
  }
  if (draft.smtpEncryption === "none") draft.smtpEncryption = "tls";
  return draft;
}

function providerInput(c: MailDraft, restaurantId: number): EmailProviderInput {
  const common = { restaurantId, id: c.id, isActive: true };
  if (c.provider === "gmail") {
    return { ...common, provider: c.provider, gmailFromEmail: c.gmailFromEmail, gmailAppPassword: c.gmailAppPassword };
  }
  return {
    ...common, provider: c.provider, smtpHost: c.smtpHost, smtpPort: c.smtpPort,
    smtpEncryption: c.smtpEncryption === "ssl" ? "ssl" : "tls", smtpFromEmail: c.smtpFromEmail,
    smtpUsername: c.smtpUsername, smtpPassword: c.smtpPassword,
    imapHost: c.imapHost, imapPort: c.imapPort, imapUseSmtp: c.imapUseSmtp,
    ...(!c.imapUseSmtp && { imapUsername: c.imapUsername, imapPassword: c.imapPassword }),
  };
}

// webmail_provider_v1: the saved snapshot is always redacted. Keep typed
// passwords local to this mounted account; never put them in the query cache.
export function useEmailProviderConfig(restaurantId: number) {
  const api = useMemo(() => createClient({ baseUrl: "" }).config, []);
  const { pushToast } = useToasts();
  const [saved, setSaved] = useState<EmailProviderConfig>();
  const [draft, setDraft] = useState<MailDraft>();
  const [operation, setOperation] = useState<"check" | "save" | null>(null);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setError("");
    void api.getEmailProviderConfig().then((res) => {
      if (!current) return;
      if (!res.success || !res.config || res.restaurantId !== restaurantId) {
        setError("No se puede acceder a la cuenta de este restaurante. Recarga la página.");
        return;
      }
      setSaved(res.config);
      setDraft(editConfig(res.config));
    }).catch(() => {
      if (current) setError("No se pudo cargar la configuración del correo.");
    });
    return () => { current = false; };
  }, [api, restaurantId, attempt]);

  function update(patch: Partial<MailDraft>) {
    setVerified(false);
    setError("");
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      if (patch.provider) return { ...next, ...emptySecrets };
      // Do not silently submit the preset Titan IMAP destination with a new
      // provider's password when the receiving server is collapsed on mobile.
      if (patch.smtpHost !== undefined && prev.imapUseSmtp && prev.smtpHost !== patch.smtpHost &&
          ((prev.smtpHost === "smtp.titan.email" && prev.imapHost === "imap.titan.email") ||
           (prev.smtpHost === "smtp.gmail.com" && prev.imapHost === "imap.gmail.com"))) {
        next.imapHost = "";
      }
      return next;
    });
  }

  async function submit(action: "save" | "check") {
    if (!draft || operation) return;
    setOperation(action);
    setError("");
    try {
      const input = providerInput(draft, restaurantId);
      if (action === "check") {
        setVerified(false);
        const res = await api.checkEmailProviderConfig(input);
        if (!res.success) throw new Error(res.message);
        setVerified(true);
      } else {
        const res = await api.setEmailProviderConfig(input);
        if (!res.success) throw new Error(res.message);
        setDraft(editConfig(res.config));
        setSaved(res.config);
        pushToast({ kind: "success", title: "Configuración de correo guardada" });
      }
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No se pudo completar la operación de correo.");
    } finally {
      setOperation(null);
    }
  }

  return {
    draft, saved, update, submit, operation, verified, error,
    retry: () => setAttempt((n) => n + 1),
    cancel: () => { if (saved) update(editConfig(saved)); },
  };
}
