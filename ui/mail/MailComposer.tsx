import React, { useEffect, useRef, useState } from "react";
import { Mark, Node } from "@tiptap/core";
import Bold from "@tiptap/extension-bold";
import Blockquote from "@tiptap/extension-blockquote";
import Document from "@tiptap/extension-document";
import Italic from "@tiptap/extension-italic";
import Link from "@tiptap/extension-link";
import { BulletList, ListItem } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Text from "@tiptap/extension-text";
import { Placeholder, UndoRedo } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import {
  ArrowLeft,
  ArrowRight,
  Bold as BoldIcon,
  Check,
  CheckCheck,
  ChevronDown,
  Ellipsis,
  Image,
  Italic as ItalicIcon,
  Link2,
  List,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Paperclip,
  PenLine,
  Pencil,
  RefreshCw,
  Reply,
  ReplyAll,
  Save,
  Send,
  Sparkles,
  Trash2,
  Underline,
  X,
} from "lucide-react";
import { DropdownMenu } from "../inputs/DropdownMenu";
import {
  cleanMailBody,
  HtmlMessage,
  MailButton,
  mailbox,
  MailFile,
  MessageHeading,
  messageText,
  SenderAvatar,
  useCompactMail,
} from "./MailReader";
import type { ComposeMode, Message, Outgoing } from "./types";
import "./reader.css";

type ComposerProps = {
  reader?: React.ReactNode;
  mode: ComposeMode;
  imapOffline?: boolean;
  message?: Message;
  from: string;
  onClose: () => void;
  onSubmit: (data: Outgoing, draft: boolean) => Promise<void>;
  generate: (instruction: string, previous: string, signal: AbortSignal) => Promise<string>;
  onDirty: (dirty: boolean) => void;
};

const maxBytes = 15 * 1024 * 1024;
const sizeError = "Los adjuntos superan los 15 MB. Quita algún archivo para continuar.";
const fields = { to: "Para", cc: "Cc", bcc: "Cco" } as const;
type AddressField = keyof typeof fields;

// A comma inside a quoted display name is not a recipient separator.
function recipients(value: string) {
  const parts: string[] = [];
  let quoted = false;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (quoted && value[i] === "\\") i++;
    else if (value[i] === '"') quoted = !quoted;
    else if (!quoted && (value[i] === "," || value[i] === ";")) {
      parts.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...parts, value.slice(start).trim()].filter(Boolean);
}

function initialMessage({ mode, from, message }: ComposerProps): Outgoing {
  const blank: Outgoing = {
    to: "",
    cc: "",
    bcc: "",
    subject: "",
    html: "",
    text: "",
    inReplyTo: "",
    retained: [],
    files: [],
  };
  if (!message || mode === "new") return blank;
  const { to = "", cc = "", bcc = "", subject = "", text = "", html = "" } = message;
  const retained = (message.attachments ?? []).map((_, i) => i);
  if (mode === "draft") return { ...blank, to, cc, bcc, subject, text, html, retained };
  if (mode === "forward") return { ...blank, retained, subject: /^fwd?:/i.test(subject) ? subject : `Fwd: ${subject}` };
  const own = mailbox(from).address.toLowerCase();
  const sentByMe = mailbox(message.from).address.toLowerCase() === own;
  const target = message.replyTo?.trim() || (sentByMe ? to : message.from);
  const used = new Set([own, ...recipients(target).map((s) => mailbox(s).address.toLowerCase())]);
  const others =
    mode !== "replyAll"
      ? []
      : [...recipients(to), ...recipients(cc)].filter((value) => {
          const email = mailbox(value).address.toLowerCase();
          if (used.has(email)) return false;
          used.add(email);
          return true;
        });
  return {
    ...blank,
    to: target,
    cc: others.join(", "),
    subject: /^re:/i.test(subject) ? subject : `Re: ${subject}`,
    inReplyTo: message.messageId,
  };
}

function validate(data: Outgoing, draft: boolean) {
  for (const field of Object.keys(fields) as AddressField[]) {
    const values = recipients(data[field]);
    if (!draft && field === "to" && !values.length) return "Introduce un destinatario en Para.";
    if (
      /[\r\n]/.test(data[field]) ||
      values.some((value) => !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(mailbox(value).address))
    ) {
      return `Revisa las direcciones de ${fields[field]}. Separa los destinatarios con comas.`;
    }
  }
  if (/[\r\n]/.test(data.subject)) return "Revisa el asunto del mensaje.";
  if (!draft && !data.subject.trim()) return "Escribe el asunto antes de enviar.";
  if (!draft && !data.text.trim() && !data.files.length && !data.retained.length)
    return "Escribe un mensaje o adjunta un archivo.";
  return "";
}

function textHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/\r\n?/g, "\n")
    .split("\n\n")
    .map((p) => `<p>${p.replaceAll("\n", "<br>")}</p>`)
    .join("");
}

function outgoingMessage(data: Outgoing, forward?: Message) {
  const addresses = (s: string) =>
    recipients(s)
      .map((value) => mailbox(value).address)
      .join(", ");
  const outgoing = { ...data, to: addresses(data.to), cc: addresses(data.cc), bcc: addresses(data.bcc) };
  if (!forward) return outgoing;
  const quote = [
    "---------- Mensaje reenviado ----------",
    `De: ${forward.from}`,
    `Fecha: ${forward.date}`,
    `Asunto: ${forward.subject}`,
    `Para: ${forward.to}`,
    ...(forward.cc ? [`Cc: ${forward.cc}`] : []),
    "",
    messageText(forward),
  ].join("\n");
  return {
    ...outgoing,
    text: `${data.text}\n\n${quote}`,
    html: `${data.html}<blockquote>${textHtml(quote)}</blockquote>`,
  };
}

function Original({ message, id }: { message: Message; id: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="mc-original" data-testid={id}>
      <MessageHeading message={message} id={id} />
      <div className={`mc-plain ${expanded ? "" : "mc-excerpt"}`} data-testid={`${id}-body`} dir="auto">
        {expanded ? messageText(message) : message.preview || message.text || messageText(message)}
      </div>
      <button
        className="mc-link"
        aria-expanded={expanded}
        type="button"
        onClick={() => setExpanded(!expanded)}
        data-testid={`${id}-expand`}
      >
        {expanded ? "Ocultar mensaje" : "Ver mensaje completo"}
        <ChevronDown size={16} aria-hidden data-testid={`${id}-expand-icon`} />
      </button>
    </section>
  );
}

function AddressRow({
  field,
  value,
  change,
  children,
}: {
  field: AddressField;
  value: string;
  change: (value: string) => void;
  children?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const items = recipients(value);
  const id = `mail-compose-${field}`;
  return (
    <div className="mc-row mc-field" data-testid={`${id}-row`}>
      <label htmlFor={id} data-testid={`${id}-label`}>
        {fields[field]}
      </label>
      <div className="mc-flex mc-chips" data-testid={`${id}-addresses`}>
        {!editing &&
          items.map((item, index) => (
            <div key={index} className="mc-chip" data-testid={`${id}-chip-${index}`}>
              <button
                type="button"
                className="mc-ellipsis"
                title={item}
                onClick={() => input.current?.focus()}
                data-testid={`${id}-edit-${index}`}
              >
                {item}
              </button>
              <MailButton
                id={`${id}-remove-${index}`}
                icon={X}
                label={`Quitar ${item}`}
                onClick={() => change(items.filter((_, n) => n !== index).join(", "))}
              />
            </div>
          ))}
        <input
          ref={input}
          id={id}
          value={editing ? value : ""}
          autoComplete="off"
          inputMode="email"
          spellCheck={false}
          placeholder={field === "to" && !items.length ? "Introduce un destinatario" : ""}
          onChange={(event) => change(event.target.value)}
          onFocus={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          data-testid={id}
        />
      </div>
      {children}
    </div>
  );
}

// The campaign editor stores Markdown. Mail uses the same Tiptap primitives but
// keeps both MIME alternatives, including underlining and soft line breaks.
const extensions = [
  Document,
  Paragraph,
  Text,
  Bold,
  Italic,
  BulletList,
  ListItem,
  Blockquote,
  UndoRedo,
  Placeholder.configure({ placeholder: "Escribe tu mensaje…" }),
  Link.configure({
    openOnClick: false,
    autolink: false,
    linkOnPaste: false,
    isAllowedUri: (value) => /^https?:\/\//i.test(value),
  }),
  Mark.create({
    name: "underline",
    parseHTML: () => [{ tag: "u" }],
    renderHTML: () => ["u", 0],
    addKeyboardShortcuts() {
      return { "Mod-u": () => this.editor.commands.toggleMark(this.name) };
    },
  }),
  Node.create({
    name: "hardBreak",
    inline: true,
    group: "inline",
    selectable: false,
    parseHTML: () => [{ tag: "br" }],
    renderHTML: () => ["br"],
    renderText: () => "\n",
    addKeyboardShortcuts() {
      return { "Shift-Enter": () => this.editor.commands.insertContent({ type: this.name }) };
    },
  }),
];

function Formatting({ editor, attach }: { editor: Editor; attach: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const tools = [
    { name: "bold", label: "Negrita", icon: BoldIcon },
    { name: "italic", label: "Cursiva", icon: ItalicIcon },
    { name: "underline", label: "Subrayado", icon: Underline },
    { name: "bulletList", label: "Lista", icon: List },
    { name: "link", label: "Enlace", icon: Link2 },
  ];
  const active = useEditorState({ editor, selector: ({ editor }) => tools.map((tool) => editor.isActive(tool.name)) });
  const choose = (accept: string) => {
    if (!input.current) return;
    input.current.accept = accept;
    input.current.click();
  };
  return (
    <>
      <div className="mc-row mc-format" role="group" aria-label="Formato y adjuntos" data-testid="mail-compose-format">
        {tools.map(({ name, label, icon }, i) => (
          <MailButton
            key={name}
            id={`mail-compose-${name}`}
            icon={icon}
            label={label}
            aria-pressed={active[i]}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (name === "link") setLink(link === null ? String(editor.getAttributes("link").href ?? "") : null);
              else if (name === "bulletList") editor.chain().focus().toggleBulletList().run();
              else editor.chain().focus().toggleMark(name).run();
            }}
          />
        ))}
        <MailButton
          className="mc-end"
          id="mail-compose-image"
          icon={Image}
          label="Adjuntar imagen"
          onClick={() => choose("image/*")}
        />
        <MailButton
          id="mail-compose-attach"
          icon={Paperclip}
          label="Adjuntar archivos (máximo 15 MB)"
          onClick={() => choose("")}
        />
        <input
          type="file"
          hidden
          multiple
          ref={input}
          onChange={(event) => {
            attach(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
          data-testid="mail-compose-files-input"
        />
      </div>
      {link !== null && (
        <form
          className="mc-row mc-field"
          data-testid="mail-compose-link-form"
          onSubmit={(event) => {
            event.preventDefault();
            const href = link.trim();
            const chain = editor.chain().focus().extendMarkRange("link");
            if (!href) chain.unsetLink().run();
            else if (editor.state.selection.empty && !editor.isActive("link"))
              chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
            else chain.setLink({ href }).run();
            setLink(null);
          }}
        >
          <input
            autoFocus
            type="url"
            pattern="https?://.+"
            placeholder="https://…"
            aria-label="Dirección del enlace"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            className="mc-flex"
            data-testid="mail-compose-link-url"
          />
          <button type="submit" className="mc-link" data-testid="mail-compose-link-apply">
            {link ? "Aplicar" : "Quitar enlace"}
          </button>
          <MailButton id="mail-compose-link-close" label="Cancelar" icon={X} onClick={() => setLink(null)} />
        </form>
      )}
    </>
  );
}

function openSheet(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

function Suggestion({
  message,
  reader,
  generate,
  previous,
  onAccept,
  onCancel,
}: {
  message: Message;
  reader?: React.ReactNode;
  generate: ComposerProps["generate"];
  previous: string;
  onAccept: (value: string) => void;
  onCancel: () => void;
}) {
  const compact = useCompactMail();
  const [value, setValue] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const run = async (change: string) => {
    if (request.current) return;
    if (new TextEncoder().encode(change).length > 4000) {
      setError("Las indicaciones son demasiado largas. Acórtalas para continuar.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const result = await generate(change, value || previous, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.trim()) throw new Error("No hay una sugerencia disponible. Prueba de nuevo.");
      setValue(result.trim());
      setEditing(false);
      setInstruction("");
    } catch (reason) {
      if (!controller.signal.aborted)
        setError(reason instanceof Error ? reason.message : "No se ha podido generar la respuesta.");
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setPending(false);
      }
    }
  };
  useEffect(() => () => request.current?.abort(), []);
  if (value === null) {
    const directions = (
      <div
        className="mc-intent"
        data-testid="mail-ai-intent"
        data-observe={pending ? "mail-ai-pending" : error ? "mail-ai-failed" : "mail-ai-idle"}
      >
        <div className="mc-row" data-testid="mail-ai-intent-title">
          <Sparkles size={18} aria-hidden data-testid="mail-ai-intent-icon" />
          <h2 className="mc-flex" id="mail-ai-intent-heading" data-testid="mail-ai-intent-heading">
            Responder con IA
          </h2>
          <MailButton id="mail-ai-cancel" icon={X} label="Cancelar" onClick={onCancel} />
        </div>
        <label className="mc-row" htmlFor="mail-ai-direction" data-testid="mail-ai-direction-label">
          ¿Qué quieres responder?
          <span className="mc-end" data-testid="mail-ai-optional">
            Opcional
          </span>
        </label>
        <textarea
          id="mail-ai-direction"
          data-testid="mail-ai-direction"
          value={instruction}
          disabled={pending}
          placeholder="Ej.: pregunta cuántos menús vegetarianos necesitan. No confirmes la reserva todavía."
          onChange={(event) => {
            setInstruction(event.target.value);
            setError("");
          }}
        />
        <p role={error ? "alert" : "status"} data-testid="mail-ai-direction-status">
          {error || (pending ? "Preparando el borrador…" : "Podrás revisar el borrador antes de enviarlo.")}
        </p>
        <MailButton
          id="mail-ai-generate"
          kind="primary"
          icon={pending ? LoaderCircle : Sparkles}
          label={pending ? "Generando…" : error ? "Reintentar" : "Generar respuesta"}
          disabled={pending}
          onClick={() => void run(instruction.trim())}
        />
      </div>
    );
    return compact ? (
      <>
        {reader}
        <dialog
          ref={openSheet}
          className="mc-sheet"
          aria-labelledby="mail-ai-intent-heading"
          data-testid="mail-ai-sheet"
          onCancel={(event) => {
            event.preventDefault();
            onCancel();
          }}
        >
          {directions}
        </dialog>
      </>
    ) : (
      <div className="mc-scroll" data-testid="mail-ai-intent-context">
        <Original message={message} id="mail-intent-original" />
        {directions}
      </div>
    );
  }
  const actions = (
    <footer className="mc-footer mc-ai-actions" data-testid="mail-ai-actions">
      <MailButton
        id="mail-ai-regenerate"
        icon={RefreshCw}
        kind="secondary"
        label="Regenerar"
        disabled={pending}
        onClick={() => void run(instruction.trim())}
      />
      <MailButton
        id="mail-ai-edit"
        icon={Pencil}
        kind="secondary"
        label={editing ? "Ver resultado" : "Editar"}
        disabled={pending || (!editing && !value)}
        onClick={() => setEditing(!editing)}
      />
      <MailButton
        id="mail-ai-accept"
        className="mc-end"
        icon={Check}
        kind="primary"
        label="Aceptar"
        disabled={pending || !value.trim()}
        onClick={() => onAccept(value)}
      />
    </footer>
  );
  return (
    <>
      <div
        className="mc-scroll mc-review"
        data-testid="mail-ai-panel"
        data-observe={pending ? "mail-ai-pending" : error ? "mail-ai-failed" : "mail-ai-ready"}
      >
        <div className="mc-wide" data-testid="mail-ai-context">
          <Original message={message} id="mail-ai-original" />
        </div>
        <div className="mc-row mc-ai-title" data-testid="mail-ai-title">
          <MailButton id="mail-ai-back" className="mc-narrow" icon={X} label="Cancelar propuesta" onClick={onCancel} />
          <Sparkles className="mc-wide" size={18} aria-hidden data-testid="mail-ai-title-icon" />
          <h2 className="mc-flex" data-testid="mail-ai-heading">
            {compact ? "Propuesta" : "Respuesta sugerida"}
          </h2>
          {compact && actions}
          <span className="mc-wide" data-testid="mail-ai-unsent">
            Sin enviar
          </span>
          <MailButton id="mail-ai-close" className="mc-wide" icon={X} label="Cancelar propuesta" onClick={onCancel} />
        </div>
        <div className="mc-row mc-narrow mc-ai-sender" data-testid="mail-ai-sender">
          <SenderAvatar sender={message.from} id="mail-ai" />
          <strong className="mc-flex mc-ellipsis" data-testid="mail-ai-name">
            {mailbox(message.from).name}
          </strong>
          <span data-testid="mail-ai-unsent-mobile">Sin enviar</span>
        </div>
        <p className="mc-instructions" data-testid="mail-ai-instructions">
          Revisa los datos antes de aceptar. Podrás editar la respuesta antes de enviarla.
        </p>
        {error && (
          <div role="alert" className="mc-error" data-testid="mail-ai-error">
            {error}
          </div>
        )}
        <div className="mc-suggestion" aria-live="polite" aria-busy={pending} data-testid="mail-ai-result">
          {pending && (
            <div className="mc-row" role="status" data-testid="mail-ai-generating">
              <LoaderCircle className="mc-spin" size={18} aria-hidden data-testid="mail-ai-progress" />
              Preparando respuesta…
            </div>
          )}
          {editing ? (
            <textarea
              aria-label="Editar sugerencia"
              autoFocus
              value={value}
              disabled={pending}
              onChange={(event) => setValue(event.target.value)}
              data-testid="mail-ai-edit-text"
            />
          ) : (
            value
          )}
        </div>
        <form
          className="mc-row mc-instruction"
          data-testid="mail-ai-request"
          onSubmit={(event) => {
            event.preventDefault();
            if (!pending && instruction.trim()) void run(instruction.trim());
          }}
        >
          <PenLine size={18} aria-hidden data-testid="mail-ai-request-icon" />
          <input
            className="mc-flex"
            value={instruction}
            disabled={pending}
            aria-label="Pide un cambio a la IA"
            placeholder={compact ? "Pide un cambio a la IA" : "Pide un cambio, por ejemplo: «Hazla más breve»"}
            onChange={(event) => setInstruction(event.target.value)}
            data-testid="mail-ai-instruction"
          />
          <button
            type="submit"
            className="mc-icon"
            disabled={pending || !instruction.trim()}
            aria-label="Aplicar instrucciones"
            data-testid="mail-ai-apply"
          >
            <ArrowRight size={18} data-testid="mail-ai-apply-icon" />
          </button>
        </form>
      </div>
      {!compact && actions}
    </>
  );
}

export function MailComposer(props: ComposerProps) {
  const { mode, message, from, onClose, onDirty, onSubmit, generate } = props;
  const reply = mode === "ai" || mode === "reply" || mode === "replyAll";
  const forward = mode === "forward" ? message : undefined;
  const [data, setData] = useState(() => initialMessage(props));
  const [saved, setSaved] = useState(data);
  const [savedAt, setSavedAt] = useState("");
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [headers, setHeaders] = useState(!reply || mode === "replyAll" || Boolean(message?.replyTo));
  const [showCc, setShowCc] = useState(Boolean(data.cc));
  const [showBcc, setShowBcc] = useState(Boolean(data.bcc));
  const compact = useCompactMail();
  const [reviewing, setReviewing] = useState<"reader" | "editor" | null>(mode === "ai" && message ? "reader" : null);
  const [payload, setPayload] = useState<Outgoing | null>(null);
  const step = reviewing ? "ai" : payload ? "preview" : "edit";
  const locked = useRef(false);
  const dirty = saved !== data;
  const files = data.retained.map((index) => message?.attachments?.[index]);
  // Replacing an IMAP draft invalidates its UID. Reopen it before referencing
  // retained attachments again; the replacement may have different indexes.
  const closeAfterSave = mode === "draft" && data.retained.length > 0;
  const saveLabel = closeAfterSave ? "Guardar y cerrar" : "Guardar borrador";
  const bytes = [...files, ...data.files].reduce((n, file) => n + (file?.size ?? 0), 0);
  const [initialContent] = useState(() => {
    const html = data.html && typeof document !== "undefined" ? cleanMailBody(data.html).html.trim() : "";
    return html || textHtml(data.text);
  });
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    content: initialContent,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Mensaje",
        "data-testid": "mail-compose-body",
        "data-observe": "mail-edit-body",
      },
      transformPastedHTML: (html) => cleanMailBody(html).html,
      handleDOMEvents: {
        drop: (_view, event) => {
          event.preventDefault();
          return true;
        },
      },
    },
    onUpdate: ({ editor }) => patch({ text: editor.getText(), html: editor.getHTML() }),
  });

  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  function patch(changes: Partial<Outgoing>) {
    setData((current) => ({ ...current, ...changes }));
    setError("");
  }
  function close() {
    if (
      locked.current ||
      (dirty && !window.confirm("¿Descartar los cambios sin guardar? El último borrador guardado se conservará."))
    )
      return;
    onDirty(false);
    onClose();
  }
  function prepare(draft: boolean) {
    if (!editor || locked.current) return;
    // Always serialize the restricted editor schema, never an incoming draft's raw HTML.
    const outgoing = outgoingMessage({ ...data, text: editor.getText(), html: editor.getHTML() }, forward);
    const problem = bytes > maxBytes ? sizeError : validate(outgoing, draft);
    setError(problem);
    if (!problem) return outgoing;
  }
  async function submit(draft: boolean, automatic = false) {
    if (locked.current || reviewing) return;
    // Send exactly the previewed snapshot, not a second serialization of mutable state.
    const outgoing = draft ? prepare(true) : payload;
    if (!outgoing) return;
    locked.current = true;
    setBusy(draft ? "save" : "send");
    try {
      await onSubmit(outgoing, draft);
      if (draft && !closeAfterSave) {
        // A save only acknowledges the version it started with. Later typing stays dirty.
        setSaved(data);
        setSavedAt(new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }));
      } else {
        onDirty(false);
        onClose();
      }
    } catch (reason) {
      const detail = reason instanceof Error ? reason.message : "Inténtalo de nuevo.";
      setError(`${draft ? "No se ha guardado el borrador." : "No se ha podido enviar."} ${detail}`);
      if (!automatic) setPayload(null);
    } finally {
      locked.current = false;
      setBusy(null);
    }
  }
  const autoSave = useRef(submit);
  useEffect(() => {
    autoSave.current = submit;
  });
  useEffect(() => {
    // Files can be large and retained indexes refer to the original message. Save
    // those drafts explicitly rather than repeatedly uploading or remapping files.
    if (
      props.imapOffline ||
      !dirty ||
      busy ||
      error ||
      step !== "edit" ||
      !editor ||
      data.files.length ||
      data.retained.length ||
      !data.text.trim() ||
      validate(data, true)
    )
      return;
    const timer = window.setTimeout(() => void autoSave.current(true, true), 4000);
    return () => window.clearTimeout(timer);
  }, [dirty, busy, error, step, editor, data, props.imapOffline]);

  const title = reply
    ? mode === "replyAll"
      ? "Responder a todos"
      : "Responder"
    : forward
      ? "Reenviar mensaje"
      : mode === "draft"
        ? "Editar borrador"
        : "Nuevo mensaje";
  const save = () => void submit(true);
  const preview = () => setPayload(prepare(false) ?? null);
  const sendAction = (
    <MailButton
      id="mail-compose-send"
      icon={Send}
      kind="primary"
      label={reply ? "Enviar respuesta" : "Enviar"}
      disabled={!!busy || !editor}
      onClick={preview}
    />
  );
  const aiAction = reply && message && (
    <MailButton
      id="mail-compose-ai"
      kind="ai"
      label="Revisar con IA"
      icon={Sparkles}
      disabled={!!busy || !editor}
      onClick={() => setReviewing("editor")}
    />
  );
  const headerRow = (field: AddressField, children?: React.ReactNode) => (
    <AddressRow field={field} value={data[field]} change={(value) => patch({ [field]: value })}>
      {children}
    </AddressRow>
  );
  return (
    <section
      className={`mc-pane mc-compose ${expanded ? "mc-expanded" : ""}`}
      aria-label={title}
      data-testid="mail-compose"
      data-observe={`mail-compose-${busy || step}`}
      data-coord-id={message?.uid ?? "new"}
    >
      {reviewing && message ? (
        <Suggestion
          message={message}
          generate={generate}
          previous={data.text}
          reader={props.reader}
          onCancel={reviewing === "reader" ? close : () => setReviewing(null)}
          onAccept={(value) => {
            if (!editor) return;
            editor.commands.setContent(textHtml(value));
            setReviewing(null);
          }}
        />
      ) : (
        <>
          <div
            className="mc-scroll mc-editor-scroll"
            key={step}
            inert={closeAfterSave && busy === "save"}
            data-testid="mail-compose-scroll"
          >
            {reply && message && !expanded && !payload && (
              <div className="mc-wide" data-testid="mail-compose-context">
                <Original message={message} id="mail-compose-original" />
              </div>
            )}
            <div
              className={`mc-row mc-compose-title ${reply && !expanded ? "mc-inline" : ""}`}
              data-testid="mail-compose-title"
            >
              <MailButton
                id="mail-compose-back"
                className="mc-narrow"
                label={payload ? "Volver a editar" : "Cerrar"}
                icon={X}
                disabled={!!busy}
                onClick={payload ? () => setPayload(null) : close}
              />
              {reply &&
                !payload &&
                (mode === "replyAll" ? (
                  <ReplyAll className="mc-wide" size={18} data-testid="mail-compose-reply-all-icon" />
                ) : (
                  <Reply className="mc-wide" size={18} data-testid="mail-compose-reply-icon" />
                ))}
              <h2 className="mc-flex mc-ellipsis" data-testid="mail-compose-heading">
                {payload ? "Revisar antes de enviar" : title}
                {reply && !payload && mode !== "replyAll" && (
                  <span className="mc-wide" data-testid="mail-compose-target">
                    {" "}
                    a {mailbox(data.to).name}
                  </span>
                )}
              </h2>
              {reply && !payload && (
                <MailButton
                  id="mail-compose-recipients-toggle"
                  className="mc-wide"
                  icon={ChevronDown}
                  label="Mostrar u ocultar destinatarios"
                  aria-expanded={headers}
                  onClick={() => setHeaders(!headers)}
                />
              )}
              {!payload && (
                <MailButton
                  id="mail-compose-expand"
                  className="mc-wide"
                  label={expanded ? "Restaurar" : "Ampliar"}
                  icon={expanded ? Minimize2 : Maximize2}
                  onClick={() => setExpanded(!expanded)}
                />
              )}
              <MailButton
                id="mail-compose-close"
                className="mc-wide"
                label={payload ? "Volver a editar" : "Cerrar"}
                icon={X}
                disabled={!!busy}
                onClick={payload ? () => setPayload(null) : close}
              />
              {compact && !payload && aiAction}
              {!payload && (
                <DropdownMenu
                  label="Más opciones"
                  wrapperClassName={compact ? undefined : "mc-narrow"}
                  triggerClassName="mc-icon"
                  triggerDataTestId="mail-compose-more"
                  disabled={!!busy}
                  triggerContent={<Ellipsis size={18} data-testid="mail-compose-more-icon" />}
                  items={[
                    ...(!props.imapOffline && editor && (dirty || !savedAt)
                      ? [{ id: "save", testId: "mail-compose-menu-save", label: saveLabel, onSelect: save }]
                      : []),
                    { id: "preview", testId: "mail-compose-menu-preview", label: "Vista previa", onSelect: preview },
                  ]}
                />
              )}
              {compact && !payload && sendAction}
            </div>
            {payload ? (
              <div className="mc-preview" data-testid="mail-compose-preview">
                {[
                  ["De", from],
                  ["Para", payload.to],
                  ["Cc", payload.cc],
                  ["Cco", payload.bcc],
                  ["Asunto", payload.subject],
                ].map(
                  ([label, value]) =>
                    value && (
                      <div key={label} className="mc-field" data-testid={`mail-preview-${label}`}>
                        <strong data-testid={`mail-preview-label-${label}`}>{label}: </strong>
                        {value}
                      </div>
                    ),
                )}
                <div className="mc-plain" dir="auto" data-testid="mail-preview-body">
                  <HtmlMessage message={payload} />
                </div>
              </div>
            ) : (
              <>
                <div className={headers || expanded ? "" : "mc-narrow"} data-testid="mail-compose-headers">
                  {!forward && (
                    <div className="mc-row mc-field mc-wide mc-from" data-testid="mail-compose-from">
                      <span data-testid="mail-compose-from-label">De</span>
                      {from}
                    </div>
                  )}
                  {headerRow(
                    "to",
                    <>
                      <button
                        type="button"
                        className="mc-link"
                        aria-expanded={showCc}
                        onClick={() => setShowCc(!showCc)}
                        data-testid="mail-compose-show-cc"
                      >
                        Cc{!showCc && data.cc ? ` (${recipients(data.cc).length})` : ""}
                      </button>
                      <button
                        type="button"
                        className="mc-link"
                        aria-expanded={showBcc}
                        onClick={() => setShowBcc(!showBcc)}
                        data-testid="mail-compose-show-bcc"
                      >
                        Cco{!showBcc && data.bcc ? ` (${recipients(data.bcc).length})` : ""}
                      </button>
                    </>,
                  )}
                  {showCc && headerRow("cc")}
                  {showBcc && headerRow("bcc")}
                  <div className="mc-row mc-field" data-testid="mail-compose-subject-row">
                    <label className="mc-wide" htmlFor="mail-compose-subject" data-testid="mail-compose-subject-label">
                      Asunto
                    </label>
                    <input
                      className="mc-flex"
                      id="mail-compose-subject"
                      aria-label="Asunto"
                      placeholder="Asunto"
                      value={data.subject}
                      onChange={(event) => patch({ subject: event.target.value })}
                      data-testid="mail-compose-subject"
                    />
                  </div>
                </div>
                {editor && (
                  <Formatting
                    editor={editor}
                    attach={(selected) => {
                      if (bytes + selected.reduce((n, file) => n + file.size, 0) > maxBytes)
                        setError("No se han añadido los archivos. El límite total es de 15 MB.");
                      else if (selected.length) patch({ files: [...data.files, ...selected] });
                    }}
                  />
                )}
                <EditorContent
                  editor={editor}
                  className={`mc-editor ${forward ? "mc-forward-editor" : ""}`}
                  data-testid="mail-compose-editor"
                />
                {forward && (
                  <div className="mc-forward" data-testid="mail-compose-forward">
                    <strong data-testid="mail-compose-forward-label">Mensaje reenviado</strong>
                    <Original message={forward} id="mail-compose-forward-original" />
                  </div>
                )}
              </>
            )}
            {data.files.length + files.length > 0 && (
              <div className="mc-files" data-testid="mail-compose-files">
                {files.map(
                  (file, i) =>
                    file && (
                      <MailFile
                        key={`original-${i}`}
                        id={`mail-compose-retained-${i}`}
                        file={file}
                        remove={
                          payload ? undefined : () => patch({ retained: data.retained.filter((_, n) => n !== i) })
                        }
                      />
                    ),
                )}
                {data.files.map((file, i) => (
                  <MailFile
                    key={i}
                    id={`mail-compose-file-${i}`}
                    file={file}
                    remove={payload ? undefined : () => patch({ files: data.files.filter((_, n) => n !== i) })}
                  />
                ))}
              </div>
            )}
          </div>
          {props.imapOffline && (
            <div role="status" className="mc-notice" data-testid="mail-compose-offline">
              IMAP sin conexión. No se guardarán borradores ni se garantiza la copia en Enviados.
            </div>
          )}
          {(error || bytes > maxBytes) && (
            <div role="alert" className="mc-error" data-testid="mail-compose-error" data-observe="mail-compose-error">
              {error || sizeError}
            </div>
          )}
          {!payload && (
            <div role="status" className="mc-row mc-save-status" data-testid="mail-compose-status">
              {busy === "save" ? (
                "Guardando borrador…"
              ) : dirty ? (
                "Cambios sin guardar"
              ) : savedAt ? (
                <>
                  <CheckCheck size={18} aria-hidden data-testid="mail-compose-saved-icon" />
                  Borrador guardado · {savedAt}
                </>
              ) : null}
            </div>
          )}
          {(!compact || payload) && (
            <footer className="mc-footer mc-compose-actions" data-testid="mail-compose-actions">
              {payload ? (
                <>
                  <MailButton
                    id="mail-compose-edit"
                    icon={ArrowLeft}
                    kind="secondary"
                    label="Volver a editar"
                    disabled={!!busy}
                    onClick={() => setPayload(null)}
                  />
                  <MailButton
                    id="mail-compose-confirm"
                    className="mc-end"
                    icon={Send}
                    kind="primary"
                    label={busy ? "Enviando…" : "Confirmar envío"}
                    disabled={!!busy}
                    onClick={() => void submit(false)}
                  />
                </>
              ) : (
                <>
                  {sendAction}
                  {aiAction}
                  <MailButton
                    id="mail-compose-save"
                    icon={Save}
                    kind={reply ? "icon" : "secondary"}
                    label={saveLabel}
                    disabled={!!props.imapOffline || !!busy || !editor || (!dirty && !!savedAt)}
                    onClick={save}
                  />
                  <MailButton
                    id="mail-compose-discard"
                    className="mc-end"
                    icon={Trash2}
                    label="Descartar cambios y cerrar"
                    disabled={!!busy}
                    onClick={close}
                  />
                </>
              )}
            </footer>
          )}
        </>
      )}
    </section>
  );
}
