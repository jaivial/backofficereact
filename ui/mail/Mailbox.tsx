import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { mailApi } from "../../api/modules/webmail";
import { Button } from "../actions/Button";
import { useToasts } from "../feedback/useToasts";
import { Modal } from "../overlays/Modal";
import { ConfirmDialog } from "../overlays/ConfirmDialog";
import { MailFolders, MailList, folderLabel, pageSize } from "./MailList";
import { MailReader } from "./MailReader";
import { MailComposer } from "./MailComposer";
import { MailStatus } from "./MailStatus";
import type { Mailbox as Account, MailRef, ComposeMode, Message, Outgoing } from "./types";

// Zustand owns only navigation and ephemeral selection. Query owns server state.
function makeStore(folder: string) {
  return create(() => ({
    folder,
    query: "",
    filter: "all",
    page: 1,
    menu: false,
    selected: [] as number[],
    current: undefined as MailRef | undefined,
    mode: undefined as ComposeMode | undefined,
    live: false,
  }));
}
type Command = { action: string; ids: number[]; folder: string; validity: number; target?: string };
type Api = ReturnType<typeof mailApi>;

function useMailStream(api: Api, folder: string, update: ReturnType<typeof makeStore>["setState"]) {
  const client = useQueryClient();
  useEffect(() => {
    if (!folder) return;
    const source = typeof EventSource === "undefined" ? null : new EventSource(api.stream(folder));
    let connected = false;
    function refresh() {
      void client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "message" });
    }
    function offline() {
      update({ live: false });
    }
    function ready() {
      update({ live: true });
      if (connected) refresh();
      connected = true;
    }
    source?.addEventListener("ready", ready);
    source?.addEventListener("changed", () => {
      update({ live: true });
      refresh();
    });
    source?.addEventListener("offline", offline);
    source?.addEventListener("error", offline);
    return () => {
      source?.close();
      update({ live: false });
    };
  }, [api, client, folder, update]);
}

export function Mailbox({
  box,
  restaurant,
  folderError,
  discovering = false,
}: {
  discovering?: boolean;
  box: Account;
  restaurant: number;
  folderError: Error | null;
}) {
  const { folders, account } = box;
  const inbox = folders.find((f) => f.role === "inbox") ?? folders[0];
  const [useBox] = useState(() => makeStore(inbox?.name ?? "INBOX"));
  const update = useBox.setState;
  const { folder, query, filter, page, menu, current, mode, live, selected } = useBox();
  const active = folders.find((f) => f.name === folder) ?? inbox;
  const api = useMemo(() => mailApi(restaurant, account), [restaurant, account]);
  const client = useQueryClient();
  const { pushToast } = useToasts();
  const [dialog, setDialog] = useState<Command>();
  const [newName, setNewName] = useState("");
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const saved = useRef<MailRef | undefined>(undefined);
  const submission = useRef("");
  useMailStream(api, inbox && !discovering ? folder : "", update);
  const list = useQuery({
    enabled: !!inbox && !discovering,
    queryKey: ["list", account, folder, query, filter, page],
    queryFn: ({ signal }) => api.list(folder, query, filter, page, signal),
    refetchInterval: live ? 120000 : 30000,
  });
  const detail = useQuery({
    queryKey: ["message", account, current],
    queryFn: ({ signal }) => api.message(current!, signal),
    enabled: !!current,
    staleTime: Infinity,
    gcTime: 60_000,
  });
  const rows = list.data?.messages ?? [];
  const validity = list.data?.validity ?? 0;
  const index = rows.findIndex((row) => row.uid === current?.uid);
  const message = useMemo(() => {
    const row = list.data?.messages.find((row) => row.uid === current?.uid);
    if (!detail.data || !row) return detail.data;
    return { ...detail.data, seen: row.seen, starred: row.starred };
  }, [detail.data, list.data, current]);
  const refresh = useCallback(() => {
    void client.invalidateQueries({ queryKey: ["folders"] });
    void client.invalidateQueries({ queryKey: ["list"] });
  }, [client]);
  const change = useCallback(
    (fields: { page?: number; filter?: string; query?: string; folder?: string }) => {
      if (useBox.getState().mode) return;
      update({ ...fields, menu: false, current: undefined, selected: [] });
    },
    [update, useBox],
  );
  useEffect(() => {
    if (mode || !list.data) return;
    if (active && active.name !== folder) change({ folder: active.name, page: 1, filter: "all", query: "" });
    else if (current && current.validity !== validity) change({ page: 1 });
    else if (page > 1 && !rows.length) change({ page: Math.max(1, Math.ceil(list.data.total / pageSize)) });
    else if (selected.length) {
      const remaining = selected.filter((id) => rows.some((row) => row.uid === id));
      if (remaining.length !== selected.length) update({ selected: remaining });
    }
  }, [mode, list.data, active, folder, current, validity, page, rows, selected, change, update]);
  const mutation = useMutation({
    mutationFn: (c: Command) => api.action(c.folder, c.validity, c.ids, c.action, c.target),
    onError: (e) => pushToast({ kind: "error", title: e.message }),
    onSuccess: (_, c) => {
      setDialog(undefined);
      setNewName("");
      refresh();
      const state = useBox.getState();
      if (state.folder === c.folder) {
        if (["move", "delete"].includes(c.action) && state.current && c.ids.includes(state.current.uid) && !state.mode)
          update({ current: undefined });
        update({ selected: [] });
      }
      if (c.action === "create") pushToast({ kind: "success", title: "Carpeta creada" });
    },
  });
  const action = (action: string, ids: number[]) => {
    if (mutation.isPending || mode) return;
    const command: Command = { action, ids, folder, validity };
    if (["move", "delete", "create"].includes(action)) {
      setDialog(command);
      return;
    }
    if (["trash", "archive", "spam"].includes(action)) {
      const dest = folders.find((f) => f.role === action);
      if (!dest || dest.name === folder) {
        setDialog({ ...command, action: "move" });
        return;
      }
      command.action = "move";
      command.target = dest.name;
    }
    mutation.mutate(command);
  };
  const compose = (mode: ComposeMode) => {
    saved.current = mode === "draft" ? current : undefined;
    submission.current = "";
    update({ mode, menu: false, selected: [], ...(mode === "new" ? { current: undefined } : {}) });
  };
  const open = (row: Message) => {
    const ref = { folder, validity, uid: row.uid };
    update({ current: ref, selected: [] });
    if (active.role === "drafts") {
      saved.current = ref;
      submission.current = "";
      update({ mode: "draft" });
    } else if (!row.seen) action("read", [row.uid]);
  };
  const onClose = () => {
    update({ mode: undefined, ...(mode === "draft" ? { current: undefined } : {}) });
    setDirty(false);
  };
  const generate = useCallback(
    (instruction: string, previous: string, signal: AbortSignal) => {
      if (!current) return Promise.reject(new Error("Abre el mensaje original."));
      return api.generate(current, instruction, previous, signal);
    },
    [api, current],
  );
  const download = useCallback((i: number) => api.attachment(current!, i), [api, current]);
  async function submit(data: Outgoing, draft: boolean) {
    if (submitting) throw new Error("Hay otra operación en curso.");
    setSubmitting(true);
    try {
      const id = draft ? crypto.randomUUID() : (submission.current ||= crypto.randomUUID());
      const result = await api.submit(id, data, draft, current, saved.current);
      if (result.warning) pushToast({ kind: "info", title: result.warning, timeoutMs: 10000 });
      if (draft) {
        const drafts = folders.find((f) => f.role === "drafts");
        if (result.uid && result.validity && drafts)
          saved.current = { folder: drafts.name, uid: result.uid, validity: result.validity };
        else saved.current = undefined;
      } else if (!result.warning) pushToast({ kind: "success", title: "Mensaje enviado" });
      refresh();
    } finally {
      setSubmitting(false);
    }
  }
  useEffect(() => {
    if (!dirty && !submitting) return;
    function guard(event: MouseEvent) {
      const link = (event.target as Element)?.closest?.("a[href]");
      if (!link || link.hasAttribute("download") || link.getAttribute("target") === "_blank") return;
      if (submitting || !window.confirm("¿Salir de Correo y descartar los cambios sin guardar?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, [dirty, submitting]);
  const stale = folderError || list.error;
  if (!active && !mode)
    return (
      <MailStatus error={folderError} retry={refresh} settings title="No hay carpetas disponibles">
        <Button variant="primary" data-testid="mail-offline-compose" onClick={() => compose("new")}>
          Redactar
        </Button>
      </MailStatus>
    );
  const reader =
    current && message && active ? (
      <MailReader
        key={`${folder}:${current.uid}`}
        message={message}
        onCompose={compose}
        onAction={(a) => action(a, [current.uid])}
        onBack={() => update({ current: undefined })}
        attachmentUrl={download}
        position={(page - 1) * pageSize + index + 1}
        total={list.data?.total || 0}
        canPrev={index > 0}
        canNext={index >= 0 && index + 1 < rows.length}
        onStep={(d) => open(rows[index + d])}
        isTrash={active.role === "trash"}
      />
    ) : null;
  return (
    <section
      className="wm-box"
      data-testid="mailbox"
      data-observe="webmail_v1"
      aria-busy={discovering || list.isLoading}
      data-menu={menu}
      data-detail={!!current || !!mode}
      data-dirty={dirty}
    >
      <div className="wm-sync" data-testid="mail-sync" role="status" data-live={live && !stale}>
        {stale ? "Sin actualizar" : live ? "Sincronizado" : "Conectando…"}
      </div>
      {active && (
        <div className="wm-navigation" inert={discovering || !!mode || submitting} data-testid="mail-navigation">
          <MailFolders
            active={active}
            folders={folders}
            starred={filter === "starred" && folder === inbox.name}
            create={() => action("create", [])}
            close={() => update({ menu: false })}
            compose={() => compose("new")}
            select={(folder, starred) => change({ folder, filter: starred ? "starred" : "all", query: "", page: 1 })}
          />
          <MailList
            key={folder}
            folder={active}
            query={query}
            page={page}
            filter={filter}
            active={current?.uid}
            selected={selected}
            onSelect={(selected) => update({ selected })}
            data={list.data}
            loading={discovering || list.isFetching}
            error={list.error}
            change={change}
            refresh={refresh}
            menu={() => update({ menu: true })}
            open={open}
            action={action}
            compose={() => compose("new")}
          />
        </div>
      )}
      <div className="wm-detail" data-testid="mail-detail">
        {mode && (mode === "new" || message) ? (
          <MailComposer
            imapOffline={!inbox}
            key={mode}
            mode={mode}
            message={message}
            from={box.from}
            reader={reader}
            generate={generate}
            onSubmit={submit}
            onClose={onClose}
            onDirty={setDirty}
          />
        ) : current && message ? (
          reader
        ) : (
          <>
            <MailStatus
              scope="detail"
              title={current ? undefined : "Selecciona un mensaje"}
              error={detail.error}
              retry={() => void detail.refetch()}
            />
            {current && (
              <Button data-testid="mail-back-to-list" onClick={() => update({ current: undefined, mode: undefined })}>
                Volver a la lista
              </Button>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        testId="mail-delete"
        open={dialog?.action === "delete"}
        title="¿Eliminar definitivamente?"
        message="Se borrarán los mensajes seleccionados de la papelera. No podrás recuperarlos."
        danger
        confirmText="Eliminar"
        busy={mutation.isPending}
        onClose={() => setDialog(undefined)}
        onConfirm={() => {
          if (dialog) mutation.mutate(dialog);
        }}
      />
      <Modal
        open={!!dialog && dialog.action !== "delete"}
        onClose={() => {
          setDialog(undefined);
          setNewName("");
        }}
        testId="mail-folder-dialog"
        size="sm"
        title="Carpetas"
      >
        <h2 data-testid="mail-dialog-title" className="bo-modalTitle">
          {dialog?.action === "create" ? "Nueva carpeta" : "Mover a…"}
        </h2>
        {dialog?.action === "create" ? (
          <form
            data-testid="mail-create-form"
            className="wm-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (newName.trim() && !mutation.isPending) mutation.mutate({ ...dialog, target: newName.trim() });
            }}
          >
            <input
              data-testid="mail-new-folder-name"
              className="bo-input"
              placeholder="Nombre de la carpeta"
              aria-label="Nombre de la carpeta"
              maxLength={100}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              disabled={!newName.trim() || mutation.isPending}
              data-testid="mail-folder-save"
            >
              Crear
            </Button>
          </form>
        ) : (
          dialog &&
          folders
            .filter((f) => f.name !== folder)
            .map((f, i) => (
              <Button
                key={f.name}
                data-testid={`mail-target-${i}`}
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ ...dialog, target: f.name })}
              >
                {folderLabel(f)}
              </Button>
            ))
        )}
      </Modal>
    </section>
  );
}
