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

type SearchUser = Participant & {
  messagePrivacy: string;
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
          src={user.profilePhotoUrl}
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
  const [startingConversation, setStartingConversation] = useState(false);
  const [draft, setDraft] = useState("");
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const selectedIdRef = useRef("");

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
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
          body: JSON.stringify({ content }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not send message.");
        return;
      }

      setMessages((current) => [...current, data.message]);
      setDraft("");
      loadConversations(search);
    } catch {
      setError("Message could not be sent. Check your connection.");
    } finally {
      setSending(false);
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

  return (
    <section className="grid min-w-0 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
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
        className={`card flex min-h-[560px] min-w-0 flex-col overflow-hidden ${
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
            <header className="flex items-center gap-3 border-b border-black/5 p-4">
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
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto bg-paper/40 p-4">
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

                  return (
                    <div
                      key={message.id}
                      className={`flex ${own ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[75%] ${
                          own
                            ? "rounded-br-md bg-emerald-700 text-white"
                            : "rounded-bl-md border border-black/5 bg-white"
                        }`}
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
                          <p className="text-sm">📷 Photo attachment</p>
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
                          <div className="mt-1 flex gap-1">
                            {message.reactions.map((reaction) => (
                              <span
                                key={reaction.id}
                                className="rounded-full bg-black/5 px-2 py-0.5 text-xs"
                              >
                                {reaction.emoji}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={sendMessage}
              className="flex items-end gap-2 border-t border-black/5 p-3 sm:p-4"
            >
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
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
                placeholder="Write a message..."
                aria-label="Write a message"
                rows={1}
                maxLength={5000}
                className="max-h-32 min-h-11 min-w-0 flex-1 resize-y rounded-xl border border-black/10 bg-paper px-4 py-3 text-sm outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="min-h-11 shrink-0 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sending ? "Sending..." : "Send"}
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