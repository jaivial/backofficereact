import React, { useEffect, useState } from "react";
import {
  Archive,
  ArrowLeft,
  ListFilter,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  FolderPlus,
  Inbox,
  Mail,
  MailOpen,
  Menu,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  SquarePen,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { Select } from "../inputs/Select";
import { MailButton, mailbox } from "./MailReader";
import { MailStatus, mailSettings } from "./MailStatus";
import type { Folder, MailPage, Message } from "./types";

const roles = [
  ["inbox", "Recibidos", Inbox],
  ["starred", "Destacados", Star],
  ["sent", "Enviados", Send],
  ["drafts", "Borradores", FileText],
  ["archive", "Archivados", Archive],
  ["spam", "Spam", ShieldAlert],
  ["trash", "Papelera", Trash2],
] as const;
export const folderLabel = (folder: Folder) => roles.find(([key]) => key === folder.role)?.[1] ?? folder.name;
const filters = [
  ["all", "Todos"],
  ["unread", "No leídos"],
  ["starred", "Destacados"],
  ["attachments", "Con adjuntos"],
].map(([value, label]) => ({ value, label }));
export const pageSize = 30;

type FolderProps = {
  folders: Folder[];
  active: Folder;
  starred: boolean;
  select: (name: string, starred?: boolean) => void;
  create: () => void;
  compose: () => void;
  close: () => void;
};
export function MailFolders({ folders, active, starred, select, create, compose, close }: FolderProps) {
  const inbox = folders.find((f) => f.role === "inbox");
  const standard = roles.flatMap(([role]) =>
    role === "starred" && inbox ? [{ ...inbox, role, unread: 0 }] : folders.filter((f) => f.role === role),
  );
  const item = (f: Folder, index: number) => {
    const Icon = roles.find(([role]) => f.role === role)?.[2] ?? FolderIcon;
    const selected = starred ? f.role === "starred" : f.name === active.name && f.role !== "starred";
    const id = `mail-folder-${f.role}-${index}`;
    return (
      <button
        type="button"
        className="wm-folder"
        data-testid={id}
        aria-current={selected ? "page" : undefined}
        title={folderLabel(f)}
        key={id}
        onClick={() => select(f.name, f.role === "starred")}
      >
        <Icon size={18} />
        <span data-testid={`${id}-label`}>{folderLabel(f)}</span>
        {f.unread > 0 && <b data-testid={`${id}-count`}>{f.unread}</b>}
      </button>
    );
  };
  return (
    <nav className="wm-folders" aria-label="Carpetas de correo" data-testid="mail-folders">
      <div className="wm-row wm-compact wm-folder-head" data-testid="mail-folders-header">
        <h2 data-testid="mail-folders-title">Carpetas</h2>
        <MailButton
          id="mail-folders-compose"
          className="wm-compose"
          icon={SquarePen}
          label="Redactar"
          onClick={compose}
        />
        <MailButton id="mail-folders-close" label="Cerrar carpetas" icon={X} onClick={close} />
      </div>
      <div className="wm-row wm-new" data-testid="mail-folders-actions">
        <MailButton id="mail-compose-new" kind="primary" label="Redactar" icon={SquarePen} onClick={compose} />
      </div>
      <div data-testid="mail-folders-main" className="wm-groups">
        {standard.map(item)}
        <div className="wm-row wm-custom" data-testid="mail-custom-folders">
          Mis carpetas
          <MailButton id="mail-folder-create" label="Nueva carpeta" icon={FolderPlus} onClick={create} />
        </div>
        {folders.filter((f) => f.role === "custom").map(item)}
      </div>
      <a className="wm-folder wm-settings" href={mailSettings} data-testid="mail-open-settings">
        <Settings size={18} />
        Ajustes de correo
      </a>
    </nav>
  );
}

function shortDate(raw: string) {
  const date = new Date(raw);
  if (!Number.isFinite(date.valueOf())) return "";
  const now = new Date();
  if (now.toDateString() === date.toDateString())
    return date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  now.setDate(now.getDate() - 1);
  return now.toDateString() === date.toDateString()
    ? "Ayer"
    : date.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
type ListProps = {
  folder: Folder;
  page: number;
  filter: string;
  query: string;
  data?: MailPage;
  error: Error | null;
  loading: boolean;
  selected: number[];
  active?: number;
  onSelect: (uids: number[]) => void;
  open: (row: Message) => void;
  action: (action: string, ids: number[]) => void;
  change: (fields: { page?: number; filter?: string; query?: string }) => void;
  refresh: () => void;
  menu: () => void;
  compose: () => void;
};

function MessageRow({
  item,
  selected,
  active,
  recipient,
  toggle,
  open,
  action,
}: {
  item: Message;
  selected: boolean;
  active: boolean;
  recipient: boolean;
  toggle: () => void;
  open: () => void;
  action: ListProps["action"];
}) {
  const id = `mail-row-${item.uid}`;
  const sender = mailbox(recipient ? item.to : item.from).name || "Sin dirección";
  return (
    <article className="wm-item" data-unread={!item.seen} data-active={active || selected} data-testid={id}>
      <input
        type="checkbox"
        aria-label={`Seleccionar ${sender}`}
        checked={selected}
        onChange={toggle}
        data-testid={`${id}-select`}
      />
      <button
        type="button"
        className="wm-open"
        onClick={open}
        aria-current={active || undefined}
        data-testid={`${id}-open`}
      >
        <span className="wm-row" data-testid={`${id}-head`}>
          <strong data-testid={`${id}-from`}>
            {recipient ? "Para: " : ""}
            {sender}
          </strong>
          {item.hasAttachments && <Paperclip size={15} />}
          <time data-testid={`${id}-time`} dateTime={item.date}>
            {shortDate(item.date)}
          </time>
        </span>
        <span className="wm-subject" data-testid={`${id}-subject`}>
          {item.subject || "(Sin asunto)"}
        </span>
        <small data-testid={`${id}-preview`}>{item.preview || (item.hasAttachments ? "Archivos adjuntos" : "")}</small>
      </button>
      <button
        type="button"
        className="wm-star"
        data-testid={`${id}-star`}
        aria-pressed={item.starred}
        aria-label={item.starred ? "Quitar destacado" : "Destacar"}
        onClick={() => action(item.starred ? "unstar" : "star", [item.uid])}
      >
        <Star size={17} fill={item.starred ? "currentColor" : "none"} />
      </button>
    </article>
  );
}

export function MailList(p: ListProps) {
  const { folder, selected, data, action, query, change } = p;
  const [search, setSearch] = useState(query);
  const [searching, setSearching] = useState(!!query);
  const field = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searching && !selected.length) field.current?.focus();
  }, [searching, selected.length]);
  useEffect(() => setSearch(query), [query, folder.name]);
  useEffect(() => {
    if (search.trim() === query) return;
    const timer = setTimeout(() => change({ query: search.trim(), page: 1 }), 400);
    return () => clearTimeout(timer);
  }, [search, query, change]);
  const list = data?.messages ?? [];
  const toggle = (uid: number) =>
    p.onSelect(selected.includes(uid) ? selected.filter((n) => n !== uid) : [...selected, uid]);
  const offset = (p.page - 1) * pageSize;
  const trash = folder.role === "trash";
  return (
    <section className="wm-list" data-testid="mail-list" aria-label="Mensajes">
      <div
        className="wm-search"
        data-searching={searching || !!search}
        data-filtered={p.filter !== "all"}
        data-testid="mail-search-wrap"
        data-observe="webmail_list_controls"
      >
        {!selected.length && (
          <div className="wm-row wm-list-title" data-testid="mail-filter-bar">
            <MailButton id="mail-menu" className="wm-compact" label="Carpetas" icon={Menu} onClick={p.menu} />
            <h2 title={folderLabel(folder)} data-testid="mail-folder-title">
              {folderLabel(folder)}
            </h2>
            {folder.unread > 0 && (
              <span
                className="wm-compact wm-count"
                data-testid="mail-unread-count"
                aria-label={`${folder.unread} sin leer`}
              >
                {folder.unread}
              </span>
            )}
            <MailButton
              id="mail-search-open"
              className="wm-compact wm-search-open"
              icon={Search}
              label="Buscar"
              onClick={() => setSearching(true)}
            />
            <MailButton
              id="mail-refresh"
              icon={RefreshCw}
              label="Actualizar"
              disabled={p.loading}
              onClick={p.refresh}
            />
            <MailButton
              id="mail-compact-compose"
              className="wm-compact wm-compose"
              label="Redactar"
              icon={SquarePen}
              onClick={p.compose}
            />
          </div>
        )}
        <MailButton
          id="mail-search-back"
          className="wm-compact wm-search-back"
          icon={ArrowLeft}
          label="Cerrar búsqueda"
          onClick={() => {
            setSearching(false);
            setSearch("");
            if (query) change({ query: "", page: 1 });
          }}
        />
        <label data-testid="mail-search-field">
          <Search size={18} />
          <input
            aria-label="Buscar en esta carpeta"
            data-testid="mail-search"
            ref={field}
            type="search"
            placeholder="Buscar en el correo"
            value={search}
            maxLength={150}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {!selected.length && (
          <div className="wm-filter" data-testid="mail-filter-trigger">
            <ListFilter className="wm-compact" aria-hidden size={18} data-testid="mail-filter-icon" />
            <Select
              data-testid="mail-filter"
              size="sm"
              fitWidestOption={false}
              ariaLabel={`Filtrar mensajes: ${filters.find((f) => f.value === p.filter)?.label}`}
              value={p.filter}
              options={filters}
              onChange={(filter) => change({ filter, page: 1 })}
            />
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="wm-row wm-bulk" data-testid="mail-bulk">
          <MailButton
            id="mail-bulk-all"
            icon={CheckCheck}
            label="Seleccionar página"
            onClick={() => p.onSelect(list.map((row) => row.uid))}
          />
          <strong data-testid="mail-selected-count">{selected.length}</strong>
          <MailButton
            id="mail-bulk-read"
            icon={MailOpen}
            label="Marcar como leídos"
            onClick={() => action("read", selected)}
          />
          <MailButton
            id="mail-bulk-unread"
            icon={Mail}
            label="Marcar como no leídos"
            onClick={() => action("unread", selected)}
          />
          <MailButton id="mail-bulk-move" icon={FolderInput} label="Mover" onClick={() => action("move", selected)} />
          <MailButton
            id="mail-bulk-trash"
            icon={Trash2}
            label={trash ? "Eliminar definitivamente" : "Mover a la papelera"}
            onClick={() => action(trash ? "delete" : "trash", selected)}
          />
          <MailButton id="mail-bulk-clear" icon={X} label="Cancelar selección" onClick={() => p.onSelect([])} />
        </div>
      )}
      <div className="wm-pages" key={`${folder.name}:${p.page}:${query}:${p.filter}`} data-testid="mail-pages">
        <div className="wm-rows" data-testid="mail-rows" aria-busy={p.loading}>
          {list.map((item) => (
            <MessageRow
              key={item.uid}
              item={item}
              selected={selected.includes(item.uid)}
              active={p.active === item.uid}
              recipient={["sent", "drafts"].includes(folder.role)}
              toggle={() => toggle(item.uid)}
              open={() => (selected.length ? toggle(item.uid) : p.open(item))}
              action={action}
            />
          ))}
          {!data && !p.error ? (
            <div
              className="wm-skeleton"
              role="status"
              aria-label="Cargando mensajes"
              data-testid="mail-loading"
              data-observe="mail-list-loading"
            >
              {Array.from({ length: 14 }, (_, i) => (
                <div key={i} className="wm-item" aria-hidden="true" data-testid={`mail-loading-row-${i}`} />
              ))}
            </div>
          ) : (
            !list.length && (
              <MailStatus
                scope="list"
                error={p.error}
                retry={p.refresh}
                title={data ? (query || p.filter !== "all" ? "Sin resultados" : "No hay mensajes") : undefined}
              />
            )
          )}
        </div>
        {data && (p.page > 1 || data.total > pageSize) && (
          <div className="wm-row wm-pagination" data-testid="mail-pagination">
            <MailButton
              id="mail-page-prev"
              icon={ChevronLeft}
              label="Página anterior"
              disabled={p.page === 1}
              onClick={() => change({ page: p.page - 1 })}
            />
            {offset + 1}–{offset + list.length} de {data.total}
            <MailButton
              id="mail-page-next"
              icon={ChevronRight}
              label="Página siguiente"
              disabled={offset + list.length >= data.total}
              onClick={() => change({ page: p.page + 1 })}
            />
          </div>
        )}
      </div>
    </section>
  );
}
