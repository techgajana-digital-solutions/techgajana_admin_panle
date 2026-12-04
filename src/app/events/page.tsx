"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Eye,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { StatusToast, type ToastMessage } from "@/components/StatusToast";
import { SubmissionDetailModal } from "@/components/SubmissionDetailModal";
import { useAuth } from "@/context/AuthContext";
import { COLLECTIONS } from "@/lib/collections";
import {
  type AnySubmission,
  type EventSubmission,
  deleteSubmissionDocument,
  fetchEventSubmissions,
  formatDateTime,
} from "@/lib/submissions";

export default function EventsPage() {
  const { user, loading: authLoading } = useAuth();
  const [enquiries, setEnquiries] = useState<EventSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedSubmission, setSelectedSubmission] =
    useState<AnySubmission | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventSubmission | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchEventSubmissions();
      setEnquiries(rows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Event enquiries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading || !user) return;
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, user, loadData]);

  const eventOptions = useMemo(() => {
    return Array.from(new Set(enquiries.map((e) => e.eventName))).sort();
  }, [enquiries]);

  const statusOptions = useMemo(() => {
    return Array.from(
      new Set(enquiries.map((e) => e.status).filter(Boolean))
    ).sort();
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return enquiries.filter((item) => {
      if (eventFilter && item.eventName !== eventFilter) return false;
      if (statusFilter && item.status !== statusFilter) return false;

      if (fromTime !== null || toTime !== null) {
        if (!item.submittedAt) return false;
        const t = item.submittedAt.getTime();
        if (fromTime !== null && t < fromTime) return false;
        if (toTime !== null && t > toTime) return false;
      }

      if (q) {
        const match =
          item.attendeeName.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q) ||
          item.phone.toLowerCase().includes(q) ||
          item.eventName.toLowerCase().includes(q) ||
          item.organization.toLowerCase().includes(q) ||
          item.pageName.toLowerCase().includes(q) ||
          item.formName.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [enquiries, searchQuery, eventFilter, statusFilter, dateFrom, dateTo]);

  function clearFilters() {
    setSearchQuery("");
    setEventFilter("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSubmissionDocument(
        deleteTarget.collectionName,
        deleteTarget.id
      );
      setToast({
        type: "success",
        text: `Deleted event enquiry "${deleteTarget.id}" from "${deleteTarget.collectionName}".`,
      });
      if (selectedSubmission?.id === deleteTarget.id) {
        setSelectedSubmission(null);
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteTarget(null);
      setToast({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to delete event enquiry.",
      });
    } finally {
      setDeleting(false);
    }
  }

  const hasActiveFilters = Boolean(
    searchQuery || eventFilter || statusFilter || dateFrom || dateTo
  );

  return (
    <AdminShell
      title="Event Enquiries"
      subtitle={`Enquiries from Firestore collection: ${COLLECTIONS.events}`}
      actions={
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      <StatusToast toast={toast} onDismiss={() => setToast(null)} />

      {error && (
        <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to load event enquiries</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Filter className="h-4 w-4 text-amber-600" />
            Search &amp; Filter Enquiries
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone, event, organization..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Events ({eventOptions.length})</option>
            {eventOptions.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Event Enquiries Table */}
      <section className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Showing {filtered.length} of {enquiries.length} event enquiries
            </h2>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="text-sm">Loading event enquiries from Firestore...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center px-4">
            <p className="text-sm font-medium text-slate-700">
              No event enquiries match your criteria.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {enquiries.length === 0
                ? `No documents found in "${COLLECTIONS.events}".`
                : "Try clearing or adjusting your search filters."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4 font-semibold">Attendee / Contact</th>
                  <th className="py-3 px-4 font-semibold">Event / Form Origin</th>
                  <th className="py-3 px-4 font-semibold">Organization</th>
                  <th className="py-3 px-4 font-semibold">Submitted</th>
                  <th className="py-3 px-4 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr
                    key={`${item.collectionName}:${item.id}`}
                    className="hover:bg-slate-50/80 transition"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {item.attendeeName}
                      </div>
                      <div className="text-xs text-slate-600">
                        {item.email || "No email"}
                      </div>
                      {item.phone && (
                        <div className="text-xs text-slate-500">{item.phone}</div>
                      )}
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        ID: {item.id}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                        {item.eventName}
                      </span>
                      <div className="mt-1 text-xs font-medium text-slate-800">
                        {item.formName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Page: {item.pageName}
                      </div>
                      {item.status && (
                        <span className="mt-1 inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {item.status}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {item.organization || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(item.submittedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSubmission(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                          aria-label="Delete event enquiry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <SubmissionDetailModal
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        onRequestDelete={(item) => {
          if (item.kind === "event") {
            setDeleteTarget(item);
          }
        }}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Event Enquiry"
        description={`Are you sure you want to permanently delete the enquiry from "${deleteTarget?.attendeeName}"?`}
        documentId={deleteTarget?.id ?? ""}
        collectionName={deleteTarget?.collectionName ?? ""}
        deleting={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AdminShell>
  );
}
