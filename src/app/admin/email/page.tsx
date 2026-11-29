"use client";

import { useEffect, useMemo, useState } from "react";
import { Mail, Search, Send, Users } from "lucide-react";
import toast from "react-hot-toast";

type Recipient = { id: string; name: string | null; email: string };
type RecipientResponse = { users: Recipient[]; matchCount: number; totalCustomers: number };

export default function AdminEmailPage() {
  const [scope, setScope] = useState<"selected" | "all">("selected");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RecipientResponse>({ users: [], matchCount: 0, totalCustomers: 0 });
  const [selected, setSelected] = useState<Record<string, Recipient>>({});
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sentSummary, setSentSummary] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/admin/email?search=${encodeURIComponent(query)}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load customers");
        setResults(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setSearchError(error instanceof Error ? error.message : "Could not load customers");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const selectedCount = useMemo(() => Object.keys(selected).length, [selected]);
  const recipientCount = scope === "all" ? results.totalCustomers : selectedCount;

  function toggleRecipient(user: Recipient) {
    setSelected((current) => {
      const next = { ...current };
      if (next[user.id]) delete next[user.id];
      else next[user.id] = user;
      return next;
    });
  }

  async function sendEmail() {
    if (!subject.trim() || !message.trim()) {
      toast.error("Enter a subject and message");
      return;
    }
    if (scope === "selected" && selectedCount === 0) {
      toast.error("Select at least one customer");
      return;
    }
    const confirmed = scope !== "all" || window.confirm(
      `Send this email to all ${results.totalCustomers} customer accounts? This cannot be undone.`
    );
    if (!confirmed) return;

    setSending(true);
    setSentSummary("");
    try {
      const response = await fetch("/api/admin/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          subject,
          text: message,
          userIds: scope === "selected" ? Object.keys(selected) : undefined,
          confirmAll: scope === "all",
        }),
      });
      const data = await response.json();
      if (!response.ok && response.status !== 207) throw new Error(data.error || "Email could not be sent");
      const summary = `${data.acceptedCount} accepted by the mail provider${data.rejectedCount ? `, ${data.rejectedCount} rejected` : ""}.`;
      setSentSummary(summary);
      if (data.rejectedCount) toast.error(summary);
      else toast.success(`Email accepted for ${data.acceptedCount} customers`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Email could not be sent");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Email customers</h1>
        <p className="mt-1 text-sm text-gray-500">Compose an email for selected customers or your entire customer list.</p>
      </div>

      <section className="space-y-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-gray-800">Recipients</legend>
          <div className="flex flex-wrap gap-2">
            {(["selected", "all"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setScope(option)}
                className={`rounded-lg border px-3 py-2 text-sm font-medium ${scope === option ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 text-gray-600 hover:bg-gray-50"}`}
              >
                {option === "selected" ? "Selected customers" : "All customers"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-gray-500">
            {scope === "all" ? `${results.totalCustomers} customer accounts` : `${selectedCount} selected`}
            {scope === "all" && " will receive this email."}
          </p>
        </fieldset>

        {scope === "selected" && (
          <div className="space-y-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search customers by name or email"
                className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-gray-700"
              />
            </label>
            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>{results.matchCount} matches{results.matchCount > results.users.length ? `; showing first ${results.users.length}` : ""}</span>
              <button type="button" onClick={() => setSelected({})} className="font-medium text-gray-700 hover:underline">Clear selection</button>
            </div>
            <div className="max-h-72 overflow-y-auto rounded-lg border border-gray-200">
              {loading ? <p className="p-4 text-sm text-gray-500">Loading customers...</p>
                : searchError ? <p className="p-4 text-sm text-red-600">{searchError}</p>
                  : results.users.length === 0 ? <p className="p-4 text-sm text-gray-500">No customers found.</p>
                    : results.users.map((user) => (
                      <label key={user.id} className="flex cursor-pointer items-center gap-3 border-b border-gray-100 p-3 last:border-0 hover:bg-gray-50">
                        <input type="checkbox" checked={Boolean(selected[user.id])} onChange={() => toggleRecipient(user)} className="h-4 w-4 accent-gray-900" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-gray-900">{user.name || "Unnamed customer"}</span>
                          <span className="block truncate text-xs text-gray-500">{user.email}</span>
                        </span>
                      </label>
                    ))}
            </div>
          </div>
        )}

        <div className="space-y-4 border-t border-gray-100 pt-5">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-gray-800">Subject</span>
            <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={150} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-700" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-gray-800">Message</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={9} maxLength={10000} className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-gray-700" />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs text-gray-500"><Users className="mt-0.5 h-4 w-4 shrink-0" />Recipients are sent as BCC and won’t see one another’s email addresses.</p>
          <button type="button" disabled={sending || recipientCount === 0} onClick={sendEmail} className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50">
            {sending ? <Mail className="h-4 w-4 animate-pulse" /> : <Send className="h-4 w-4" />}
            {sending ? "Sending..." : `Send to ${recipientCount}`}
          </button>
        </div>
        {sentSummary && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{sentSummary} Provider acceptance does not guarantee inbox delivery.</p>}
      </section>
    </div>
  );
}
