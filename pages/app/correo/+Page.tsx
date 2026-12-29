import React, { useState } from "react";
import { usePageContext } from "vike-react/usePageContext";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { mailApi } from "../../../api/modules/webmail";
import { Mailbox } from "../../../ui/mail/Mailbox";
import { MailStatus } from "../../../ui/mail/MailStatus";
import "../../../ui/mail/mail.css";

// Render the final mailbox shell during SSR and folder discovery, without starting IMAP operations.
const loadingBox = { account: "", from: "", folders: [{ name: "INBOX", role: "inbox", unread: 0 }] };

function Inbox({ restaurant }: { restaurant: number }) {
  const box = useQuery({
    queryKey: ["folders", restaurant],
    queryFn: ({ signal }) => mailApi(restaurant).folders(signal),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: typeof window !== "undefined",
  });
  const identity = useQuery({
    queryKey: ["identity", restaurant],
    enabled: !!box.error && !box.data,
    queryFn: ({ signal }) => mailApi(restaurant).identity(signal),
  });
  if (!box.data && (!box.error || identity.isFetching))
    return <Mailbox box={loadingBox} restaurant={restaurant} folderError={null} discovering />;
  if (!box.data && box.error && identity.data)
    return (
      <Mailbox
        key={identity.data.account}
        box={{ ...identity.data, folders: [] }}
        restaurant={restaurant}
        folderError={box.error}
      />
    );
  if (!box.data) return <MailStatus error={box.error} retry={() => void box.refetch()} settings />;
  return <Mailbox key={box.data.account} box={box.data} restaurant={restaurant} folderError={box.error} />;
}

// A fresh, memory-only cache per signed-in page, never shared by SSR requests.
function SessionMailbox({ restaurant }: { restaurant: number }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, gcTime: 120_000, retry: false },
          mutations: { retry: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Inbox restaurant={restaurant} />
    </QueryClientProvider>
  );
}

export default function Page() {
  const session = usePageContext().bo?.session;
  if (!session) return null;
  return (
    <SessionMailbox key={`${session.user.id}:${session.activeRestaurantId}`} restaurant={session.activeRestaurantId} />
  );
}
