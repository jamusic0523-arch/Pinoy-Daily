"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Participant = {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  profilePhotoUrl: string | null;
  lastActiveAt?: string | null;
};

function getMessengerPhotoUrl(user: Participant) {
  if (!user.profilePhotoUrl) return null;
  if (user.profilePhotoUrl.startsWith("/api/profile/photo/")) {
    return user.profilePhotoUrl;
  }
  const photoVersion = user.profilePhotoUrl.split("/").pop() ?? user.profilePhotoUrl;
  return `/api/profile/photo/${encodeURIComponent(user.id)}?v=${encodeURIComponent(photoVersion)}`;
}

type SearchUser = Participant & {
  messagePrivacy: string;
};

type MessageRequestItem = {
  id: string;
  conversationId: string;
  createdAt: string;
  sender?: Participant;
  recipient?: Participant;
  conversation: {
    id: string;
    messages: { id: string; content: string | null; createdAt: string }[];
  };
};

type MessageRequests = {
  incoming: MessageRequestItem[];
  outgoing: MessageRequestItem[];
};

type BlockedUser = {
  id: string;
  createdAt: string;
  blocked: Participant;
};

type MessagePreview = {
  id: string;
  content: string | null;
  type: string;
  senderId: string;
  createdAt: string;
  unsentAt: string | null;
};

type Conversation = {
  id: string;
  members: { user: Participant }[];
  messages: MessagePreview[];
};

type Message = {
  id: string;
  content: string | null;
  type: string;
  senderId: string;
  createdAt: string;
  editedAt?: string | null;
  unsentAt: string | null;
  sender: Participant;
  replyTo?: {
    id: string;
    content: string | null;
    senderId: string;
    unsentAt: string | null;
  } | null;
  attachments?: {
    id: string;
    contentType: string;
    byteSize: number;
  }[];
  reactions?: {
    id: string;
    userId: string;
    emoji: string;
  }[];
  reads?: { userId: string; readAt: string }[];
  deliveries?: { userId: string; deliveredAt: string }[];
};

function Avatar({
  user,
  size = "h-12 w-12",
}: {
  user: Participant;
  size?: string;
}) {
  return (
    <div
      className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-black/5 bg-paper text-lg font-semibold`}
    >
      {user.profilePhotoUrl ? (
        <img
          src={getMessengerPhotoUrl(user) ?? ""}
          alt={user.name}
          className="h-full w-full object-cover"
        />
      ) : (
        user.avatar || user.name?.charAt(0)?.toUpperCase() || "?"
      )}
    </div>
  );
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getPreview(message?: MessagePreview) {
  if (!message) return "Start a conversation";
  if (message.unsentAt) return "Message unsent";
  if (message.type === "image") return "📷 Photo";
  return message.content || "Message";
}

export function MessengerClient() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [search, setSearch] = useState("");
  const [showNewMessage, setShowNewMessage] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState<SearchUser[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [selectedSearchUser, setSelectedSearchUser] = useState<SearchUser | null>(null);
  const [requestDraft, setRequestDraft] = useState("");
  const [messageRequests, setMessageRequests] = useState<MessageRequests>({
    incoming: [],
    outgoing: [],
  });
  const [showRequests, setShowRequests] = useState(false);
  const [requestTab, setRequestTab] = useState<"incoming" | "outgoing">("incoming");
  const [respondingToRequest, setRespondingToRequest] = useState("");
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [showBlockedUsers, setShowBlockedUsers] = useState(false);
  const [blockingUser, setBlockingUser] = useState(false);
  const [startingConversation, setStartingConversation] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [reactionPickerFor, setReactionPickerFor] = useState<string | null>(null);
  const [reactingTo, setReactingTo] = useState<string | null>(null);
  const [poppedMessageId, setPoppedMessageId] = useState<string | null>(null);
  const [activeMessageMenuId, setActiveMessageMenuId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [reportingMessageId, setReportingMessageId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [messageActionLoading, setMessageActionLoading] = useState<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [recipientTyping, setRecipientTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const selectedIdRef = useRef("");
  const marketConversationHandledRef = useRef<string | null>(null);
  const lastTypingSentAtRef = useRef(0);

  const selectedConversation =
    conversations.find((item) => item.id === selectedId) ?? null;
  const recipient = selectedConversation?.members[0]?.user ?? null;

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadConversations = useCallback(async (query = "") => {
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());

      const response = await fetch(
        `/api/messages/conversations${params.size ? `?${params}` : ""}`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        if (response.status === 401) {
          setError("Please log in again to use Messenger.");
        }
        return;
      }

      const data = await response.json();
      const nextConversations: Conversation[] = data.conversations ?? [];
      setConversations(nextConversations);

      if (
        selectedIdRef.current &&
        !nextConversations.some((item) => item.id === selectedIdRef.current)
      ) {
        setSelectedId("");
        selectedIdRef.current = "";
        setMessages([]);
      }
    } catch {
      setError("Could not load conversations. Check your connection.");
    } finally {
      setLoadingInbox(false);
    }
  }, []);

  const loadRequests = useCallback(async () => {
    try {
      const response = await fetch("/api/messages/requests", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      setMessageRequests({
        incoming: data.incoming ?? [],
        outgoing: data.outgoing ?? [],
      });
    } catch {
      setError("Could not load message requests.");
    }
  }, []);

  const loadBlockedUsers = useCallback(async () => {
    try {
      const response = await fetch("/api/messages/blocks", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      setBlockedUsers(data.blocks ?? []);
    } catch {
      setError("Could not load blocked users.");
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;

    try {
      const response = await fetch(
        `/api/messages/conversations/${conversationId}/messages`,
        { cache: "no-store" },
      );

      if (!response.ok) {
        if (response.status === 404) {
          setError("This conversation is no longer available.");
        }
        return;
      }

      const data = await response.json();

      if (selectedIdRef.current === conversationId) {
        const loadedMessages = (data.messages ?? []) as Message[];
        setMessages(loadedMessages);

        if (loadedMessages.length > 0) {
          const messageIds = loadedMessages.map((message) => message.id);

          await fetch(
            `/api/messages/conversations/${conversationId}/delivered`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ messageIds }),
            },
          ).catch(() => null);

          await fetch(
            `/api/messages/conversations/${conversationId}/read`,
            { method: "POST" },
          ).catch(() => null);
        }
      }
    } catch {
      setError("Could not load messages. Please try again.");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoadingInbox(true);
      loadConversations(search);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [search, loadConversations]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      loadConversations(search);
    }, 10000);

    return () => window.clearInterval(timer);
  }, [search, loadConversations]);

  useEffect(() => {
    loadRequests();
    const timer = window.setInterval(loadRequests, 15000);
    return () => window.clearInterval(timer);
  }, [loadRequests]);

  useEffect(() => {
    loadBlockedUsers();
  }, [loadBlockedUsers]);

  useEffect(() => {
    shouldAutoScrollRef.current = true;
    if (!selectedId) {
      setMessages([]);
      return;
    }

    setMessages([]);
    setLoadingMessages(true);
    loadMessages(selectedId);

    const timer = window.setInterval(() => {
      loadMessages(selectedId);
    }, 3000);

    return () => window.clearInterval(timer);
  }, [selectedId, loadMessages]);

  useEffect(() => {
    lastTypingSentAtRef.current = 0;
    setRecipientTyping(false);

    if (!selectedId) return;

    let active = true;

    async function checkTyping() {
      try {
        const response = await fetch(
          `/api/messages/conversations/${selectedId}/typing`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          if (active) setRecipientTyping(false);
          return;
        }

        const data = await response.json();

        if (active) {
          setRecipientTyping(Boolean(data.isTyping));
        }
      } catch {
        if (active) setRecipientTyping(false);
      }
    }

    void checkTyping();

    const timer = window.setInterval(() => {
      void checkTyping();
    }, 1500);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedId]);
  useEffect(() => {
    if (!shouldAutoScrollRef.current) return;

    const container = messagesContainerRef.current;
    if (!container) return;

    container.scrollTo({
      top: container.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, recipientTyping]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const content = draft.trim();

    if (!content || !selectedId || sending) return;

    setSending(true);
    setError("");

    try {
      const response = await fetch(
        `/api/messages/conversations/${selectedId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, ...(replyingTo ? { replyToId: replyingTo.id } : {}) }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not send message.");
        return;
      }

      shouldAutoScrollRef.current = true;
      setMessages((current) => [...current, data.message]);
      setDraft("");
      setReplyingTo(null);
      loadConversations(search);
    } catch {
      setError("Message could not be sent. Check your connection.");
    } finally {
      setSending(false);
    }
  }

  async function handleReaction(message: Message, emoji: string) {
    if (!selectedId || reactingTo) return;

    const ownReaction = message.reactions?.find(
      (reaction) => reaction.userId !== recipient?.id,
    );
    const removing = ownReaction?.emoji === emoji;

    setReactingTo(message.id);
    setReactionPickerFor(null);
    setActiveMessageMenuId(null);
    setError("");

    try {
      const response = await fetch(
        `/api/messages/${message.id}/reaction`,
        {
          method: removing ? "DELETE" : "PATCH",
          ...(!removing
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ emoji }),
              }
            : {}),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Could not update reaction.");
        return;
      }

      setPoppedMessageId(message.id);
      window.setTimeout(() => {
        setPoppedMessageId((current) => current === message.id ? null : current);
      }, 260);
      await loadMessages(selectedId);
    } catch {
      setError("Could not update reaction. Check your connection.");
    } finally {
      setReactingTo(null);
    }
  }

  async function handleMessageAction(
    message: Message,
    action: "reply" | "copy" | "edit" | "unsend" | "delete",
  ) {
    if (action === "reply") {
      setReplyingTo(message);
      setActiveMessageMenuId(null);
      return;
    }

    if (action === "copy") {
      if (!message.content) return;
      try {
        await navigator.clipboard.writeText(message.content);
        setActiveMessageMenuId(null);
      } catch {
        setError("Could not copy this message.");
      }
      return;
    }

    if (action === "edit") {
      setEditingMessageId(message.id);
      setEditDraft(message.content ?? "");
      setDraft(message.content ?? "");
      setReplyingTo(null);
      setActiveMessageMenuId(null);
      return;
    }

    if (action === "unsend" && !window.confirm("Unsend this message for everyone?")) {
      return;
    }

    if (action === "delete" && !window.confirm("Delete this message from your inbox only?")) {
      return;
    }

    setMessageActionLoading(message.id);
    setError("");

    try {
      const response = await fetch(
        action === "unsend"
          ? `/api/messages/${message.id}`
          : `/api/messages/${message.id}/delete-for-me`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Could not update this message.");
        return;
      }

      setActiveMessageMenuId(null);
      await loadMessages(selectedId);
      loadConversations(search);
    } catch {
      setError("Could not update this message. Check your connection.");
    } finally {
      setMessageActionLoading(null);
    }
  }

  async function saveEditedMessage(event: FormEvent) {
    event.preventDefault();
    if (!editingMessageId || !editDraft.trim() || messageActionLoading) return;

    setMessageActionLoading(editingMessageId);
    setError("");

    try {
      const response = await fetch(`/api/messages/${editingMessageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editDraft.trim() }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Could not edit this message.");
        return;
      }

      setEditingMessageId(null);
      setEditDraft("");
      setDraft("");
      await loadMessages(selectedId);
      loadConversations(search);
    } catch {
      setError("Could not edit this message. Check your connection.");
    } finally {
      setMessageActionLoading(null);
    }
  }

  async function submitMessageReport(message: Message) {
    if (messageActionLoading) return;

    setMessageActionLoading(message.id);
    setError("");

    try {
      const response = await fetch(`/api/messages/${message.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: reportReason,
          ...(reportDetails.trim() ? { details: reportDetails.trim() } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.error || "Could not report this message.");
        return;
      }

      setReportingMessageId(null);
      setActiveMessageMenuId(null);
      setReportDetails("");
      setReportReason("spam");
      setError("Your report has been submitted.");
    } catch {
      setError("Could not submit report. Check your connection.");
    } finally {
      setMessageActionLoading(null);
    }
  }

  function openConversation(id: string) {
    setError("");
    setSelectedId(id);
    selectedIdRef.current = id;
    setShowNewMessage(false);
    setSelectedSearchUser(null);
    setUserSearch("");
    setUserResults([]);
  }
  useEffect(() => {
    const requestedConversationId = new URLSearchParams(
      window.location.search,
    ).get("conversationId");

    if (!requestedConversationId) return;

    if (marketConversationHandledRef.current === requestedConversationId) {
      return;
    }

    const conversationExists = conversations.some(
      (item) => item.id === requestedConversationId,
    );

    if (!conversationExists) return;

    marketConversationHandledRef.current = requestedConversationId;

    setError("");
    setSelectedId(requestedConversationId);
    selectedIdRef.current = requestedConversationId;
    setShowNewMessage(false);
    setSelectedSearchUser(null);
    setUserSearch("");
    setUserResults([]);

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.delete("conversationId");

    window.history.replaceState(
      window.history.state,
      "",
      `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`,
    );
  }, [conversations]);

  useEffect(() => {
    if (!showNewMessage || userSearch.trim().replace(/^@/, "").length < 2) {
      setUserResults([]);
      setSearchingUsers(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearchingUsers(true);

      try {
        const response = await fetch(
          `/api/messages/users?q=${encodeURIComponent(userSearch.trim())}`,
          { cache: "no-store" },
        );
        const data = await response.json();

        if (response.ok) {
          setUserResults(data.users ?? []);
        } else {
          setUserResults([]);
        }
      } catch {
        setUserResults([]);
      } finally {
        setSearchingUsers(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [showNewMessage, userSearch]);

  async function startConversation(person: SearchUser) {
    if (startingConversation) return;

    if (person.messagePrivacy !== "everyone") {
      setSelectedSearchUser(person);
      setRequestDraft("");
      return;
    }

    setStartingConversation(true);
    setError("");

    try {
      const response = await fetch("/api/messages/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: person.id }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not start conversation.");
        return;
      }

      const conversation = data.conversation as Conversation;
      setConversations((current) => [
        conversation,
        ...current.filter((item) => item.id !== conversation.id),
      ]);
      openConversation(conversation.id);
    } catch {
      setError("Could not start conversation. Please try again.");
    } finally {
      setStartingConversation(false);
    }
  }

  async function sendMessageRequest() {
    if (!selectedSearchUser || !requestDraft.trim() || startingConversation) {
      return;
    }

    setStartingConversation(true);
    setError("");

    try {
      const response = await fetch("/api/messages/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedSearchUser.id,
          content: requestDraft.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not send message request.");
        return;
      }

      setSelectedSearchUser(null);
      setRequestDraft("");
      setUserSearch("");
      setUserResults([]);
      setShowNewMessage(false);
      setError("Message request sent.");
    } catch {
      setError("Could not send message request. Please try again.");
    } finally {
      setStartingConversation(false);
    }
  }

  async function respondToRequest(requestId: string, action: "accept" | "decline") {
    if (respondingToRequest) return;

    setRespondingToRequest(requestId);
    setError("");

    try {
      const response = await fetch("/api/messages/requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not update message request.");
        return;
      }

      await loadRequests();

      if (action === "accept" && data.request?.conversationId) {
        await loadConversations(search);
        setSelectedId(data.request.conversationId);
        selectedIdRef.current = data.request.conversationId;
        setShowRequests(false);
      }
    } catch {
      setError("Could not update message request. Please try again.");
    } finally {
      setRespondingToRequest("");
    }
  }

  async function blockUser(person: Participant) {
    if (blockingUser) return;
    const confirmed = window.confirm(
      `Block ${person.name}? They will not be able to message you, and you will not be able to message them.`
    );
    if (!confirmed) return;

    setBlockingUser(true);
    setError("");

    try {
      const response = await fetch("/api/messages/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: person.id }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not block this user.");
        return;
      }

      setSelectedId("");
      selectedIdRef.current = "";
      setMessages([]);
      await Promise.all([
        loadBlockedUsers(),
        loadConversations(search),
        loadRequests(),
      ]);
      setError(`${person.name} has been blocked.`);
    } catch {
      setError("Could not block this user. Please try again.");
    } finally {
      setBlockingUser(false);
    }
  }

  async function unblockUser(person: Participant) {
    if (blockingUser) return;
    const confirmed = window.confirm(`Unblock ${person.name}?`);
    if (!confirmed) return;

    setBlockingUser(true);
    setError("");

    try {
      const response = await fetch("/api/messages/blocks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: person.id }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not unblock this user.");
        return;
      }

      await Promise.all([loadBlockedUsers(), loadConversations(search)]);
      setError(`${person.name} has been unblocked.`);
    } catch {
      setError("Could not unblock this user. Please try again.");
    } finally {
      setBlockingUser(false);
    }
  }

  return (
    <section className={`grid min-w-0 gap-4 lg:grid-cols-[320px_minmax(0,1fr)] ${selectedId ? "pd-messenger-fullscreen" : ""}`}>
      <aside
        className={`card min-w-0 overflow-hidden ${
          selectedId ? "hidden lg:block" : "block"
        }`}
      >
        <div className="border-b border-black/5 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-leaf">MESSAGES</p>
              <h1
                className="mt-1 text-2xl font-semibold"
                style={{ fontFamily: "var(--font-display)" }}
              >
                Messenger
              </h1>
            </div>
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-medium text-muted">
              {conversations.length} chats
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowNewMessage((current) => !current);
              setSelectedSearchUser(null);
              setRequestDraft("");
              setUserSearch("");
              setUserResults([]);
              setError("");
            }}
            className="mt-4 w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            + New Message
          </button>

          <button
            type="button"
            onClick={() => {
              setShowRequests((current) => !current);
              setShowNewMessage(false);
            }}
            className="mt-2 flex w-full items-center justify-between rounded-xl border border-black/10 px-4 py-3 text-sm font-semibold transition hover:bg-paper"
          >
            <span>Message Requests</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs text-emerald-800">
              {messageRequests.incoming.length}
            </span>
          </button>

          {showRequests && (
            <div className="mt-3 rounded-xl border border-black/10 bg-paper p-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRequestTab("incoming")}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    requestTab === "incoming"
                      ? "bg-emerald-700 text-white"
                      : "bg-white text-muted"
                  }`}
                >
                  Incoming ({messageRequests.incoming.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRequestTab("outgoing")}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    requestTab === "outgoing"
                      ? "bg-emerald-700 text-white"
                      : "bg-white text-muted"
                  }`}
                >
                  Sent ({messageRequests.outgoing.length})
                </button>
              </div>

              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                {(requestTab === "incoming"
                  ? messageRequests.incoming
                  : messageRequests.outgoing
                ).length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted">
                    {requestTab === "incoming"
                      ? "No incoming message requests."
                      : "No pending sent requests."}
                  </p>
                ) : (
                  (requestTab === "incoming"
                    ? messageRequests.incoming
                    : messageRequests.outgoing
                  ).map((item) => {
                    const person =
                      requestTab === "incoming" ? item.sender : item.recipient;
                    if (!person) return null;
                    const firstMessage = item.conversation.messages[0];

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-black/5 bg-white p-3"
                      >
                        <div className="flex items-center gap-3">
                          <Avatar user={person} size="h-10 w-10" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {person.name}
                            </p>
                            <p className="truncate text-xs text-muted">
                              @{person.username || "user"} · {formatTime(item.createdAt)}
                            </p>
                          </div>
                        </div>
                        {firstMessage?.content && (
                          <p className="mt-2 break-words rounded-lg bg-paper p-2 text-sm">
                            {firstMessage.content}
                          </p>
                        )}
                        {requestTab === "incoming" ? (
                          <div className="mt-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => respondToRequest(item.id, "accept")}
                              disabled={!!respondingToRequest}
                              className="flex-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {respondingToRequest === item.id ? "Please wait..." : "Accept"}
                            </button>
                            <button
                              type="button"
                              onClick={() => respondToRequest(item.id, "decline")}
                              disabled={!!respondingToRequest}
                              className="flex-1 rounded-lg border border-black/10 px-3 py-2 text-xs font-semibold text-muted disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs font-medium text-amber-700">
                            Pending response
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowBlockedUsers((current) => !current);
              setShowRequests(false);
              setShowNewMessage(false);
            }}
            className="mt-2 flex w-full items-center justify-between rounded-xl border border-black/10 px-4 py-3 text-sm font-semibold transition hover:bg-paper"
          >
            <span>Blocked Users</span>
            <span className="rounded-full bg-paper px-2.5 py-1 text-xs text-muted">
              {blockedUsers.length}
            </span>
          </button>

          {showBlockedUsers && (
            <div className="mt-3 rounded-xl border border-black/10 bg-paper p-3">
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {blockedUsers.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted">
                    You have not blocked anyone.
                  </p>
                ) : (
                  blockedUsers.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 rounded-xl border border-black/5 bg-white p-3"
                    >
                      <Avatar user={item.blocked} size="h-10 w-10" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {item.blocked.name}
                        </p>
                        {item.blocked.username && (
                          <p className="truncate text-xs text-muted">
                            @{item.blocked.username}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => unblockUser(item.blocked)}
                        disabled={blockingUser}
                        className="rounded-lg border border-black/10 px-3 py-2 text-xs font-semibold text-leaf disabled:opacity-50"
                      >
                        Unblock
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {showNewMessage && (
            <div className="mt-3 rounded-xl border border-black/10 bg-paper p-3">
              {selectedSearchUser ? (
                <>
                  <div className="flex items-center gap-3">
                    <Avatar user={selectedSearchUser} size="h-10 w-10" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {selectedSearchUser.name}
                      </p>
                      <p className="text-xs text-muted">
                        @{selectedSearchUser.username || "user"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSearchUser(null)}
                      className="text-sm text-muted underline"
                    >
                      Back
                    </button>
                  </div>
                  <p className="mt-3 text-xs text-muted">
                    This account requires a message request. Send a short
                    introduction to start the conversation.
                  </p>
                  <textarea
                    value={requestDraft}
                    onChange={(event) => setRequestDraft(event.target.value)}
                    placeholder="Write your first message..."
                    maxLength={5000}
                    rows={3}
                    className="mt-3 w-full resize-y rounded-xl border border-black/10 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={sendMessageRequest}
                    disabled={!requestDraft.trim() || startingConversation}
                    className="mt-2 w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {startingConversation ? "Sending..." : "Send Message Request"}
                  </button>
                </>
              ) : (
                <>
                  <input
                    value={userSearch}
                    onChange={(event) => setUserSearch(event.target.value)}
                    placeholder="Search by name or @username..."
                    aria-label="Search registered users"
                    className="w-full rounded-xl border border-black/10 bg-white px-3 py-3 text-sm outline-none focus:border-emerald-600"
                  />
                  <div className="mt-2 max-h-64 overflow-y-auto">
                    {searchingUsers ? (
                      <p className="p-4 text-center text-sm text-muted">
                        Searching accounts...
                      </p>
                    ) : userSearch.trim().replace(/^@/, "").length < 2 ? (
                      <p className="p-4 text-center text-xs text-muted">
                        Enter at least 2 characters.
                      </p>
                    ) : userResults.length === 0 ? (
                      <p className="p-4 text-center text-sm text-muted">
                        No accounts found.
                      </p>
                    ) : (
                      userResults.map((person) => (
                        <button
                          type="button"
                          key={person.id}
                          onClick={() => startConversation(person)}
                          disabled={startingConversation}
                          className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition hover:bg-white disabled:opacity-50"
                        >
                          <Avatar user={person} size="h-10 w-10" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {person.name}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              @{person.username || "no username"}
                            </span>
                          </span>
                          <span className="text-xs font-semibold text-emerald-700">
                            {person.messagePrivacy === "everyone"
                              ? "Message"
                              : "Request"}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search people..."
            aria-label="Search conversations"
            className="mt-4 w-full rounded-xl border border-black/10 bg-paper px-4 py-3 text-sm outline-none transition focus:border-emerald-600"
          />
        </div>

        <div className="max-h-[650px] overflow-y-auto">
          {loadingInbox && conversations.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">
              Loading conversations...
            </p>
          ) : conversations.length === 0 ? (
            <div className="p-7 text-center">
              <div className="text-3xl">💬</div>
              <p className="mt-3 font-semibold">No conversations yet</p>
              <p className="mt-1 text-sm text-muted">
                Your conversations will appear here.
              </p>
            </div>
          ) : (
            conversations.map((conversation) => {
              const person = conversation.members[0]?.user;
              if (!person) return null;

              const lastMessage = conversation.messages[0];

              return (
                <button
                  type="button"
                  key={conversation.id}
                  onClick={() => openConversation(conversation.id)}
                  className={`flex w-full items-center gap-3 border-b border-black/5 p-4 text-left transition hover:bg-paper ${
                    selectedId === conversation.id ? "bg-paper" : ""
                  }`}
                >
                  <Avatar user={person} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {person.name}
                    </span>
                    <span className="mt-1 block truncate text-sm text-muted">
                      {getPreview(lastMessage)}
                    </span>
                  </span>
                  {lastMessage && (
                    <span className="shrink-0 text-xs text-muted">
                      {formatTime(lastMessage.createdAt)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section
        className={`card pd-messenger-chat-panel flex h-[75dvh] min-h-[420px] max-h-[800px] min-w-0 flex-col overflow-hidden lg:min-h-[560px] ${
          selectedId ? "flex" : "hidden lg:flex"
        }`}
      >
        {!selectedConversation || !recipient ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="text-5xl">💬</div>
            <h2 className="mt-4 text-xl font-semibold">Your messages</h2>
            <p className="mt-2 max-w-xs text-sm text-muted">
              Select a conversation to start chatting.
            </p>
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-3 border-b border-black/5 p-4">
              <button
                type="button"
                onClick={() => {
                  setSelectedId("");
                  selectedIdRef.current = "";
                }}
                className="rounded-lg px-2 py-2 text-sm hover:bg-paper lg:hidden"
                aria-label="Back to conversations"
              >
                ←
              </button>
              <Avatar user={recipient} size="h-10 w-10" />
              <div className="min-w-0">
                <h2 className="truncate font-semibold">{recipient.name}</h2>
                {recipient.username && (
                  <p className="truncate text-xs text-muted">
                    @{recipient.username}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => blockUser(recipient)}
                disabled={blockingUser}
                className="ml-auto rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
              >
                {blockingUser ? "Please wait..." : "Block"}
              </button>
            </header>

            <div
              ref={messagesContainerRef}
              onScroll={(event) => {
                const container = event.currentTarget;
                shouldAutoScrollRef.current =
                  container.scrollHeight - container.scrollTop - container.clientHeight <= 80;
              }}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-paper/40 p-4"
            >
              {loadingMessages && messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  Loading messages...
                </p>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  No messages yet. Say hello!
                </p>
              ) : (
                messages.map((message) => {
                  const own = message.senderId !== recipient.id;
                  const myReaction = message.reactions?.find(
                    (reaction) => reaction.userId !== recipient.id,
                  );
                  const menuOpen = activeMessageMenuId === message.id;
                  const canEdit =
                    own &&
                    message.type === "text" &&
                    !message.attachments?.length &&
                    !message.unsentAt &&
                    Date.now() - new Date(message.createdAt).getTime() <= 15 * 60 * 1000;

                  const quickReactions = [
                    "\u2764\uFE0F",
                    "\uD83D\uDE02",
                    "\uD83D\uDE2E",
                    "\uD83D\uDE22",
                    "\uD83D\uDC4D",
                  ];

                  const allReactions = [
                    ...quickReactions,
                    "\uD83D\uDC4E",
                    "\uD83D\uDE4F",
                    "\uD83D\uDD25",
                    "\uD83D\uDE21",
                  ];

                  return (
                    <div
                      key={message.id}
                      className={`flex ${own ? "justify-end" : "justify-start"}`}
                      onClick={(event) => {
                        if (
                          menuOpen &&
                          !(event.target as HTMLElement).closest("[data-message-menu]")
                        ) {
                          setActiveMessageMenuId(null);
                          setReactionPickerFor(null);
                        }
                      }}
                    >
                      <div
                        className={`relative select-none [-webkit-touch-callout:none] max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] ${
                          own
                            ? "rounded-br-md bg-emerald-700 text-white"
                            : "rounded-bl-md border border-black/5 bg-white"
                        } ${menuOpen ? "ring-2 ring-emerald-500/60" : ""} ${poppedMessageId === message.id ? "pd-message-reaction-pop" : ""}`}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          setActiveMessageMenuId(message.id);
                          setReactionPickerFor(null);
                        }}
                        onTouchStart={() => {
                          longPressTriggeredRef.current = false;
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                          }
                          longPressTimerRef.current = window.setTimeout(() => {
                            longPressTriggeredRef.current = true;
                            setActiveMessageMenuId(message.id);
                            setReactionPickerFor(null);
                          }, 500);
                        }}
                        onTouchEnd={() => {
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onTouchMove={() => {
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                        onTouchCancel={() => {
                          if (longPressTimerRef.current) {
                            window.clearTimeout(longPressTimerRef.current);
                            longPressTimerRef.current = null;
                          }
                        }}
                      >
                        {message.replyTo && (
                          <div
                            className={`mb-2 rounded-lg border-l-2 px-2 py-1 text-xs ${
                              own
                                ? "border-white/70 bg-white/10"
                                : "border-emerald-600 bg-paper"
                            }`}
                          >
                            {message.replyTo.unsentAt
                              ? "Original message unavailable"
                              : message.replyTo.content || "Message"}
                          </div>
                        )}

                        {message.unsentAt ? (
                          <p className="text-sm italic opacity-75">
                            Message unsent
                          </p>
                        ) : message.type === "image" ? (
                          <p className="text-sm">Photo attachment</p>
                        ) : (
                          <p className="whitespace-pre-wrap break-words text-sm">
                            {message.content}
                          </p>
                        )}

                        <div
                          className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${
                            own ? "text-white/70" : "text-muted"
                          }`}
                        >
                          {message.editedAt && <span>Edited</span>}
                          <span>{formatTime(message.createdAt)}</span>
                          {own && (
                            <span>
                              {message.reads?.some(
                                (item) => item.userId === recipient.id,
                              )
                                ? "Seen"
                                : message.deliveries?.some(
                                      (item) => item.userId === recipient.id,
                                    )
                                  ? "Delivered"
                                  : "Sent"}
                            </span>
                          )}
                        </div>

                        {message.reactions && message.reactions.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {message.reactions.map((reaction) => (
                              <span
                                key={reaction.id}
                                className={`rounded-full px-2 py-0.5 text-xs ${
                                  reaction.userId !== recipient.id
                                    ? "bg-emerald-100 ring-1 ring-emerald-500"
                                    : "bg-black/5"
                                }`}
                              >
                                {reaction.emoji}
                              </span>
                            ))}
                          </div>
                        )}

                        {menuOpen && (
                          <div
                            data-message-menu
                            className={`absolute bottom-full z-30 mb-2 w-64 max-w-[85vw] rounded-2xl border border-black/10 bg-white p-3 text-gray-900 shadow-xl ${
                              own ? "right-0" : "left-0"
                            }`}
                            onClick={(event) => event.stopPropagation()}
                          >
                            {!message.unsentAt && (
                              <>
                                <div className="flex flex-wrap items-center gap-1 border-b border-black/5 pb-3">
                                  {quickReactions.map((emoji) => (
                                    <button
                                      key={emoji}
                                      type="button"
                                      disabled={reactingTo === message.id}
                                      onClick={() => handleReaction(message, emoji)}
                                      aria-label={`React ${emoji}`}
                                      aria-pressed={myReaction?.emoji === emoji}
                                      className={`rounded-full px-2 py-1 text-lg hover:bg-paper disabled:opacity-50 ${
                                        myReaction?.emoji === emoji
                                          ? "bg-emerald-100 ring-1 ring-emerald-500"
                                          : ""
                                      }`}
                                    >
                                      {emoji}
                                    </button>
                                  ))}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReactionPickerFor((current) =>
                                        current === message.id ? null : message.id,
                                      )
                                    }
                                    aria-label="More reactions"
                                    aria-expanded={reactionPickerFor === message.id}
                                    className="rounded-full bg-paper px-3 py-1 text-sm font-semibold hover:bg-black/10"
                                  >
                                    +
                                  </button>
                                </div>

                                {reactionPickerFor === message.id && (
                                  <div className="flex flex-wrap gap-1 border-b border-black/5 py-2">
                                    {allReactions.map((emoji) => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        disabled={reactingTo === message.id}
                                        onClick={() => handleReaction(message, emoji)}
                                        aria-label={`React ${emoji}`}
                                        aria-pressed={myReaction?.emoji === emoji}
                                        className={`rounded-lg px-2 py-1 text-lg hover:bg-paper disabled:opacity-50 ${
                                          myReaction?.emoji === emoji
                                            ? "bg-emerald-100 ring-1 ring-emerald-500"
                                            : ""
                                        }`}
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}

                            <div className="mt-2 grid gap-1">
                              {!message.unsentAt && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleMessageAction(message, "reply")}
                                    className="rounded-lg px-3 py-2 text-left text-sm hover:bg-paper"
                                  >
                                    Reply
                                  </button>
                                  {message.content && (
                                    <button
                                      type="button"
                                      onClick={() => handleMessageAction(message, "copy")}
                                      className="rounded-lg px-3 py-2 text-left text-sm hover:bg-paper"
                                    >
                                      Copy
                                    </button>
                                  )}
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => handleMessageAction(message, "edit")}
                                      className="rounded-lg px-3 py-2 text-left text-sm hover:bg-paper"
                                    >
                                      Edit
                                    </button>
                                  )}
                                  {canEdit && (
                                    <button
                                      type="button"
                                      disabled={messageActionLoading === message.id}
                                      onClick={() => handleMessageAction(message, "unsend")}
                                      className="rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    >
                                      Unsend for everyone
                                    </button>
                                  )}
                                  {!own && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReportingMessageId(message.id);
                                        setReportReason("spam");
                                        setReportDetails("");
                                      }}
                                      className="rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                                    >
                                      Report message
                                    </button>
                                  )}
                                </>
                              )}

                              {!message.unsentAt && (
                                <button
                                  type="button"
                                  disabled={messageActionLoading === message.id}
                                  onClick={() => handleMessageAction(message, "delete")}
                                  className="rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  Delete for me
                                </button>
                              )}

                              {reportingMessageId === message.id && (
                                <form
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    submitMessageReport(message);
                                  }}
                                  className="mt-2 grid gap-2 border-t border-black/5 pt-3"
                                >
                                  <label className="text-xs font-semibold">
                                    Report reason
                                  </label>
                                  <select
                                    value={reportReason}
                                    onChange={(event) => setReportReason(event.target.value)}
                                    className="w-full rounded-lg border border-black/10 bg-white px-2 py-2 text-sm"
                                  >
                                    <option value="spam">Spam</option>
                                    <option value="harassment">Harassment</option>
                                    <option value="hate_speech">Hate speech</option>
                                    <option value="violence">Violence</option>
                                    <option value="sexual_content">Sexual content</option>
                                    <option value="scam">Scam</option>
                                    <option value="other">Other</option>
                                  </select>
                                  <textarea
                                    value={reportDetails}
                                    onChange={(event) => setReportDetails(event.target.value)}
                                    maxLength={2000}
                                    rows={2}
                                    placeholder="Additional details (optional)"
                                    className="w-full resize-y rounded-lg border border-black/10 bg-white px-2 py-2 text-sm"
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      type="submit"
                                      disabled={messageActionLoading === message.id}
                                      className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                    >
                                      {messageActionLoading === message.id ? "Submitting..." : "Submit report"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setReportingMessageId(null)}
                                      className="rounded-lg px-3 py-2 text-xs hover:bg-paper"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>


                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              {recipientTyping && recipient && (
                <div
                  className="flex items-center gap-2 px-1 py-1 text-xs text-muted"
                  aria-live="polite"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-600 animate-pulse" />
                  <span>{recipient.name} is typing...</span>
                </div>
              )}              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={editingMessageId ? saveEditedMessage : sendMessage}
              className="flex shrink-0 flex-wrap items-end gap-2 border-t border-black/5 p-3 sm:p-4"
            >
              {editingMessageId && (
                <div className="flex basis-full items-center justify-between gap-3 rounded-lg border-l-2 border-amber-500 bg-paper px-3 py-2">
                  <p className="text-xs font-semibold text-amber-700">
                    Editing your message
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMessageId(null);
                      setEditDraft("");
                      setDraft("");
                    }}
                    className="rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-black/5"
                  >
                    Cancel edit
                  </button>
                </div>
              )}
              {replyingTo && !editingMessageId && (
                <div className="flex basis-full items-start justify-between gap-3 rounded-lg border-l-2 border-emerald-600 bg-paper px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-700">
                      Replying to {replyingTo.sender.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {replyingTo.unsentAt
                        ? "Original message unavailable"
                        : replyingTo.content || "Message"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-muted hover:bg-black/5"
                    aria-label="Cancel reply"
                  >
                    Cancel
                  </button>
                </div>
              )}
              <textarea
                value={editingMessageId ? editDraft : draft}
                onChange={(event) => {
                  const nextValue = event.target.value;

                  if (editingMessageId) {
                    setEditDraft(nextValue);
                    return;
                  }

                  setDraft(nextValue);

                  if (nextValue.trim() && selectedId) {
                    const now = Date.now();

                    if (now - lastTypingSentAtRef.current >= 2000) {
                      lastTypingSentAtRef.current = now;

                      void fetch(
                        `/api/messages/conversations/${selectedId}/typing`,
                        { method: "POST" },
                      ).catch(() => null);
                    }
                  }
                }}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={editingMessageId ? "Edit your message..." : "Write a message..."}
                aria-label={editingMessageId ? "Edit your message" : "Write a message"}
                rows={1}
                maxLength={5000}
                className="max-h-32 min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-black/10 bg-paper px-4 py-3 text-sm outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={
                  editingMessageId
                    ? !editDraft.trim() || messageActionLoading === editingMessageId
                    : !draft.trim() || sending
                }
                className="min-h-11 shrink-0 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingMessageId
                  ? messageActionLoading === editingMessageId
                    ? "Saving..."
                    : "Save changes"
                  : sending
                    ? "Sending..."
                    : "Send"}
              </button>
            </form>
          </>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 lg:col-span-2"
        >
          {error}
          <button
            type="button"
            onClick={() => setError("")}
            className="ml-3 font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}