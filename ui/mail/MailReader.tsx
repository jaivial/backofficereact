import React, { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Ellipsis,
  FolderInput,
  Forward,
  ImageOff,
  Mail,
  MailOpen,
  Reply,
  ReplyAll,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { formatFileSize, isValidImageFile } from "../../lib/imageCompressor";
import { Button } from "../actions/Button";
import { Modal } from "../overlays/Modal";
import { DropdownMenu } from "../inputs/DropdownMenu";
import type { Attachment, ComposeMode, Message } from "./types";
import "./reader.css";

type ReaderProps = {
  message: Message;
  onCompose: (mode: ComposeMode) => void;
  onAction: (action: string) => void;
  onBack: () => void;
  attachmentUrl: (index: number) => string;
  position: number;
  total: number;
  onStep: (delta: number) => void;
  canPrev: boolean;
  canNext: boolean;
  isTrash: boolean;
};

const compactQuery = "(max-width: 720px), (max-aspect-ratio: 9/16)";
export function useCompactMail(query = compactQuery) {
  const media = useMemo(() => (typeof window !== "undefined" ? window.matchMedia(query) : null), [query]);
  return React.useSyncExternalStore(
    React.useCallback(
      (change) => {
        media?.addEventListener("change", change);
        return () => media?.removeEventListener("change", change);
      },
      [media],
    ),
    () => !!media?.matches,
    () => false,
  );
}

export function MailButton({
  id,
  label,
  icon: Icon,
  kind = "icon",
  ...props
}: {
  id: string;
  label: string;
  icon: LucideIcon;
  kind?: "icon" | "secondary" | "primary" | "ai";
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "id">) {
  return (
    <Button
      {...props}
      type="button"
      id={id}
      title={label}
      aria-label={label}
      data-testid={id}
      data-observe={id}
      className={`mc-button mc-${kind} ${props.className ?? ""}`}
    >
      <Icon aria-hidden size={18} data-testid={`${id}-icon`} />
      {kind !== "icon" && <span data-testid={`${id}-label`}>{label}</span>}
    </Button>
  );
}

export function MailFile({
  file,
  id,
  url,
  remove,
  preview,
}: {
  file: Pick<Attachment, "name" | "type" | "size">;
  id: string;
  url?: string;
  remove?: () => void;
  preview?: () => void;
}) {
  const ext = file.name.match(/\.([a-z0-9]{1,5})$/i)?.[1].toUpperCase() ?? "DOC";
  return (
    <div className="mc-file" data-testid={id}>
      <span className="mc-badge" data-pdf={ext === "PDF"} data-testid={`${id}-type`}>
        {ext}
      </span>
      <div className="mc-flex" data-testid={`${id}-meta`}>
        <div className="mc-ellipsis" title={file.name} dir="auto" data-testid={`${id}-name`}>
          {file.name}
        </div>
        <small data-testid={`${id}-size`}>{formatFileSize(file.size).replace(".0 ", " ").replace(".", ",")}</small>
      </div>
      {preview && (
        <button className="mc-link" data-testid={`${id}-preview`} type="button" onClick={preview}>
          Ver
        </button>
      )}
      {url && (
        <a
          className="mc-icon"
          href={url}
          download={file.name}
          aria-label={`Descargar ${file.name}`}
          data-testid={`${id}-download`}
        >
          <Download size={18} aria-hidden data-testid={`${id}-download-icon`} />
        </a>
      )}
      {remove && <MailButton id={`${id}-remove`} label={`Quitar ${file.name}`} icon={X} onClick={remove} />}
    </div>
  );
}

export function mailbox(value = "") {
  const parts = value.trim().match(/^(.*?)\s*<([^<>]+)>$/);
  const address = parts?.[2].trim() ?? value.trim();
  const name = parts?.[1].replace(/^"|"$/g, "").trim() || address;
  return { name, address };
}

function displayDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? `Hoy, ${time}`
    : `${date.toLocaleDateString("es-ES")}, ${time}`;
}

export function SenderAvatar({ sender, id }: { sender: string; id: string }) {
  const words = mailbox(sender)
    .name.split(/[\s.@]+/)
    .filter(Boolean);
  return (
    <span aria-hidden className="mc-avatar" data-testid={`${id}-avatar`}>
      {words
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

export function MessageHeading({
  message,
  id,
  onStar,
  onReply,
}: {
  message: Message;
  id: string;
  onStar?: () => void;
  onReply?: () => void;
}) {
  const [details, setDetails] = useState(false);
  const { name, address } = mailbox(message.from);
  const headers = [
    ["from", "De", message.from],
    ["reply", "Responder a", message.replyTo],
    ["to", "Para", message.to],
    ["cc", "Cc", message.cc],
    ["bcc", "Cco", message.bcc],
    ["date", "Fecha", message.date],
  ];
  return (
    <header className="mc-heading" data-testid={`${id}-heading`}>
      <div className="mc-row" data-testid={`${id}-title`}>
        <h2 className="mc-flex" dir="auto" data-testid={`${id}-subject`}>
          {message.subject || "(Sin asunto)"}
        </h2>
        {onStar && (
          <MailButton
            id={`${id}-star`}
            label={message.starred ? "Quitar destacado" : "Destacar"}
            icon={Star}
            className="mc-wide mc-star"
            aria-pressed={message.starred}
            onClick={onStar}
          />
        )}
      </div>
      <div className="mc-row mc-sender" data-testid={`${id}-sender`}>
        <SenderAvatar sender={message.from} id={id} />
        <div className="mc-flex" data-testid={`${id}-identity`}>
          <div className="mc-row" data-testid={`${id}-name-row`}>
            <strong className="mc-ellipsis" dir="auto" title={message.from} data-testid={`${id}-name`}>
              {name || "Sin remitente"}
            </strong>
            {name !== address && (
              <span className="mc-wide mc-ellipsis" data-testid={`${id}-email`}>
                {address}
              </span>
            )}
          </div>
          <button
            type="button"
            className="mc-link mc-details-toggle"
            aria-expanded={details}
            onClick={() => setDetails(!details)}
            data-testid={`${id}-toggle`}
          >
            <span className="mc-ellipsis" data-testid={`${id}-recipients`}>
              para {message.to || "destinatarios ocultos"}
            </span>
            <ChevronDown size={16} aria-hidden data-testid={`${id}-chevron`} />
          </button>
        </div>
        <time title={message.date} data-testid={`${id}-date`}>
          {displayDate(message.date)}
        </time>
        {onReply && (
          <MailButton id={`${id}-quick-reply`} label="Responder" icon={Reply} className="mc-wide" onClick={onReply} />
        )}
      </div>
      {details && (
        <div className="mc-details" data-testid={`${id}-headers`}>
          {headers.map(
            ([key, label, value]) =>
              value && (
                <div key={key} data-testid={`${id}-header-${key}`}>
                  <strong data-testid={`${id}-caption-${key}`}>{label}: </strong>
                  {value}
                </div>
              ),
          )}
        </div>
      )}
    </header>
  );
}

const bodyTags = [
  "p",
  "div",
  "span",
  "br",
  "h1",
  "h2",
  "h3",
  "h4",
  "b",
  "strong",
  "em",
  "i",
  "u",
  "s",
  "blockquote",
  "pre",
  "code",
  "ul",
  "ol",
  "li",
  "hr",
  "a",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
];

// Parse in inert template content: no resource loads, even before sanitization. Only
// the reader may resolve images. Drafts never import external resources into the app.
export function cleanMailBody(
  html: string,
  images?: { attachments: Attachment[]; url?: ReaderProps["attachmentUrl"]; remote: boolean },
) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const fragment = DOMPurify.sanitize(template.content, {
    RETURN_DOM_FRAGMENT: true,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ALLOWED_TAGS: images ? [...bodyTags, "img"] : bodyTags,
    ALLOWED_ATTR: images ? ["src", "alt", "href", "colspan", "rowspan"] : ["href"],
  });
  if (!fragment) return { html: "", blocked: false };
  let blocked = false;
  for (const element of fragment.querySelectorAll("[href],[src]")) {
    const src = element.getAttribute("src")?.trim() ?? "";
    const href = element.getAttribute("href")?.trim() ?? "";
    element.removeAttribute("href");
    element.removeAttribute("src");
    if (element.tagName === "A" && /^https?:\/\//i.test(href)) {
      // Preserve the actual destination as selectable text, never a navigation.
      if (!images) element.setAttribute("href", href);
      else if (element.textContent !== href) element.append(` (${href})`);
    }
    if (!images || element.tagName !== "IMG") continue;
    if (/^cid:/i.test(src)) {
      const cid = src.slice(4).replace(/^<|>$/g, "");
      const index = images.attachments.findIndex(
        (file) => cid && file.cid?.replace(/^<|>$/g, "") === cid && isValidImageFile(file),
      );
      if (index >= 0 && images.url) element.setAttribute("src", `${images.url(index)}&inline=1`);
    } else if (/^https:\/\//i.test(src)) {
      let url: URL;
      try {
        url = new URL(src);
      } catch {
        continue;
      }
      if (url.origin === location.origin || url.username || url.password) continue;
      if (images.remote) element.setAttribute("src", url.href);
      else blocked = true;
    }
  }
  const container = document.createElement("template");
  container.content.append(fragment);
  return { html: container.innerHTML, blocked };
}

export function messageText(message: Message) {
  if (message.text?.trim()) return message.text;
  if (!message.html || typeof document === "undefined") return message.preview;
  const template = document.createElement("template");
  template.innerHTML = cleanMailBody(message.html).html;
  for (const node of template.content.querySelectorAll("br,p,div,li,tr,blockquote,h1,h2,h3")) node.after("\n");
  return template.content.textContent?.trim() || message.preview;
}

export function HtmlMessage({
  message,
  attachmentUrl,
}: {
  message: Pick<Message, "html" | "text"> & Partial<Pick<Message, "attachments" | "preview">>;
  attachmentUrl?: ReaderProps["attachmentUrl"];
}) {
  const id = attachmentUrl ? "mail-read" : "mail-preview";
  const [remote, setRemote] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(0);
  const safe = useMemo(
    () =>
      typeof document === "undefined"
        ? null
        : cleanMailBody(message.html, {
            attachments: message.attachments ?? [],
            remote,
            url: attachmentUrl,
          }),
    [message.html, message.attachments, remote, attachmentUrl],
  );
  useEffect(() => {
    const node = frame.current;
    const body = node?.contentDocument?.body;
    if (!loaded || !node || !body) return;
    let resize = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resize);
      resize = requestAnimationFrame(() => {
        const height = `${Math.ceil(body.getBoundingClientRect().height)}px`;
        if (node.style.height !== height) node.style.height = height;
      });
    });
    observer.observe(body);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(resize);
    };
  }, [loaded]);
  if (!safe?.html.trim())
    return (
      <div className="mc-plain" data-testid={`${id}-fallback`}>
        {message.text || message.preview}
      </div>
    );
  // Same origin only to measure the document and authenticate local CID images.
  // No scripts, inline event handlers, forms, CSS from the sender or live links.
  const srcDoc = `<!doctype html><html lang="es" data-testid="mail-document"><head data-testid="mail-document-head">
    <meta data-testid="mail-document-policy" http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'${remote ? " https:" : ""}; style-src 'unsafe-inline'">
    <meta data-testid="mail-document-referrer" name="referrer" content="no-referrer">
    <style data-testid="mail-document-style">html{color-scheme:light dark}body{display:flow-root;margin:0;font:15px/1.5 system-ui,sans-serif;overflow-wrap:anywhere;color:light-dark(#343643,#d9dae4)}body>:first-child{margin-top:0}body>:last-child{margin-bottom:0}pre{white-space:pre-wrap}table,img{max-width:100%}img{height:auto;border-radius:12px}img:not([src]){display:none}blockquote{margin-inline:0;padding-left:1em;border-left:2px solid #9394a2}a{color:light-dark(#6846cc,#b9a8ff)}</style>
    </head><body data-testid="mail-document-body">${safe.html}</body></html>`;
  return (
    <>
      {safe.blocked && (
        <div className="mc-notice" data-testid="mail-read-images-notice">
          <ImageOff size={17} aria-hidden data-testid="mail-read-images-icon" /> Imágenes externas bloqueadas por
          privacidad.
          <button type="button" className="mc-link" onClick={() => setRemote(true)} data-testid="mail-read-show-images">
            Mostrar imágenes
          </button>
        </div>
      )}
      <iframe
        ref={frame}
        title="Contenido del correo"
        sandbox="allow-same-origin"
        referrerPolicy="no-referrer"
        srcDoc={srcDoc}
        onLoad={() => setLoaded((n) => n + 1)}
        className="mc-frame"
        data-testid={`${id}-html`}
        data-observe="mail-body-sanitized"
      />
    </>
  );
}

export function MailReader({
  message,
  onCompose,
  onAction,
  onBack,
  attachmentUrl,
  position,
  total,
  onStep,
  canPrev,
  canNext,
  isTrash,
}: ReaderProps) {
  const compact = useCompactMail();
  const narrow = useCompactMail("(max-width: 367px)");
  const replies = (
    <>
      <MailButton
        id="mail-read-reply"
        kind="secondary"
        label="Responder"
        icon={Reply}
        onClick={() => onCompose("reply")}
      />
      {!narrow && (
        <MailButton
          id="mail-read-reply-all"
          label="Responder a todos"
          icon={ReplyAll}
          onClick={() => onCompose("replyAll")}
        />
      )}
      <MailButton
        id="mail-read-forward"
        kind="secondary"
        label="Reenviar"
        icon={Forward}
        onClick={() => onCompose("forward")}
      />
      <MailButton
        id="mail-read-ai"
        kind="ai"
        className="mc-end"
        label="Responder con IA"
        icon={Sparkles}
        onClick={() => onCompose("ai")}
      />
    </>
  );
  const seenLabel = message.seen ? "Marcar como no leído" : "Marcar como leído";
  const toggleSeen = () => onAction(message.seen ? "unread" : "read");
  const star = () => onAction(message.starred ? "unstar" : "star");
  const attachments = message.attachments ?? [];
  const [preview, setPreview] = useState<number>();
  const photo = attachments.findIndex((file) => isValidImageFile(file) && !file.cid);
  const id = `${message.uid}:${message.messageId}:${message.date}`;
  return (
    <section
      className="mc-pane"
      aria-label="Lectura de correo"
      data-testid="mail-read"
      data-observe="mail-message-open"
      data-coord-id={message.uid}
    >
      <div className="mc-row mc-actions" data-testid="mail-read-actions">
        <MailButton
          id="mail-read-back"
          className="mc-back"
          label="Volver a la lista"
          icon={ArrowLeft}
          onClick={onBack}
        />
        {compact && replies}
        <MailButton id="mail-read-archive" label="Archivar" icon={Archive} onClick={() => onAction("archive")} />
        {!compact && (
          <>
            <MailButton id="mail-read-move" label="Mover a…" icon={FolderInput} onClick={() => onAction("move")} />
            <MailButton
              id="mail-read-seen"
              label={seenLabel}
              icon={message.seen ? Mail : MailOpen}
              onClick={toggleSeen}
            />
          </>
        )}
        <MailButton
          id="mail-read-trash"
          label={isTrash ? "Eliminar definitivamente" : "Mover a la papelera"}
          icon={Trash2}
          onClick={() => onAction(isTrash ? "delete" : "trash")}
        />
        <DropdownMenu
          label="Más acciones"
          triggerClassName="mc-icon"
          triggerDataTestId="mail-read-more"
          triggerContent={<Ellipsis size={18} data-testid="mail-read-more-icon" />}
          items={[
            ...(narrow
              ? [
                  {
                    id: "replyAll",
                    testId: "mail-read-menu-reply-all",
                    label: "Responder a todos",
                    onSelect: () => onCompose("replyAll"),
                  },
                ]
              : []),
            ...(compact
              ? [
                  { id: "move", testId: "mail-read-menu-move", label: "Mover a…", onSelect: () => onAction("move") },
                  { id: "seen", testId: "mail-read-menu-seen", label: seenLabel, onSelect: toggleSeen },
                ]
              : []),
            {
              id: "star",
              testId: "mail-read-menu-star",
              label: message.starred ? "Quitar destacado" : "Destacar",
              onSelect: star,
              icon: <Star size={16} data-testid="mail-read-menu-star-icon" />,
            },
            {
              id: "spam",
              testId: "mail-read-menu-spam",
              label: "Marcar como spam",
              onSelect: () => onAction("spam"),
              icon: <ShieldAlert size={16} data-testid="mail-read-menu-spam-icon" />,
            },
          ]}
        />
        <div className="mc-row mc-pager" data-testid="mail-read-pager">
          <span data-testid="mail-read-position">
            {position} de {total}
          </span>
          <MailButton
            id="mail-read-prev"
            label="Mensaje anterior"
            icon={ChevronLeft}
            disabled={!canPrev}
            onClick={() => onStep(-1)}
          />
          <MailButton
            id="mail-read-next"
            label="Mensaje siguiente"
            icon={ChevronRight}
            disabled={!canNext}
            onClick={() => onStep(1)}
          />
        </div>
      </div>
      <article key={id} className="mc-scroll mc-message" data-testid="mail-read-message">
        <MessageHeading message={message} id="mail-read" onStar={star} onReply={() => onCompose("reply")} />
        {message.html?.trim() ? (
          <HtmlMessage message={message} attachmentUrl={attachmentUrl} />
        ) : (
          <div className="mc-plain" dir="auto" data-testid="mail-read-plain">
            {message.text || message.preview}
          </div>
        )}
        {photo >= 0 && (
          <button
            className="mc-open-photo"
            type="button"
            data-testid="mail-read-open-photo"
            onClick={() => setPreview(photo)}
          >
            <img
              className="mc-photo"
              src={`${attachmentUrl(photo)}&inline=1`}
              alt={attachments[photo].name}
              loading="lazy"
              data-testid="mail-read-photo"
            />
          </button>
        )}
        {preview !== undefined && (
          <Modal open onClose={() => setPreview(undefined)} title="Vista previa" testId="mail-image-modal" size="lg">
            <img
              data-testid="mail-image-full"
              className="mc-full-image"
              alt={attachments[preview].name}
              src={`${attachmentUrl(preview)}&inline=1`}
            />
            <MailFile file={attachments[preview]} id="mail-preview-image" url={attachmentUrl(preview)} />
          </Modal>
        )}
        {attachments.length > 0 && (
          <div className="mc-files" data-testid="mail-read-files">
            {attachments.map((file, index) => (
              <MailFile
                key={index}
                id={`mail-read-file-${index}`}
                file={file}
                url={attachmentUrl(index)}
                preview={isValidImageFile(file) ? () => setPreview(index) : undefined}
              />
            ))}
          </div>
        )}
      </article>
      {!compact && (
        <footer className="mc-footer mc-reply-actions" data-testid="mail-read-footer">
          {replies}
        </footer>
      )}
    </section>
  );
}
