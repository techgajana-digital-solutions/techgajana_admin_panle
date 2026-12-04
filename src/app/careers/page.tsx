"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  Eye,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/context/AuthContext";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { StatusToast, type ToastMessage } from "@/components/StatusToast";
import { SubmissionDetailModal } from "@/components/SubmissionDetailModal";
import { COLLECTIONS } from "@/lib/collections";
import {
  type AnySubmission,
  type CareerSubmission,
  deleteSubmissionDocument,
  fetchCareerSubmissions,
  formatDateTime,
} from "@/lib/submissions";

export default function CareersPage() {
  const { user, loading: authLoading } = useAuth();
  const [applications, setApplications] = useState<CareerSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedSubmission, setSelectedSubmission] =
    useState<AnySubmission | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CareerSubmission | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchCareerSubmissions();
      setApplications(rows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Career applications."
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

  const jobOptions = useMemo(() => {
    return Array.from(new Set(applications.map((a) => a.jobTitle))).sort();
  }, [applications]);

  const statusOptions = useMemo(() => {
    return Array.from(
      new Set(applications.map((a) => a.status).filter(Boolean))
    ).sort();
  }, [applications]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return applications.filter((a) => {
      if (jobFilter && a.jobTitle !== jobFilter) return false;
      if (statusFilter && a.status !== statusFilter) return false;

      if (fromTime !== null || toTime !== null) {
        if (!a.submittedAt) return false;
        const t = a.submittedAt.getTime();
        if (fromTime !== null && t < fromTime) return false;
        if (toTime !== null && t > toTime) return false;
      }

      if (q) {
        const match =
          a.applicantName.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.phone.toLowerCase().includes(q) ||
          a.jobTitle.toLowerCase().includes(q) ||
          a.experience.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [applications, searchQuery, jobFilter, statusFilter, dateFrom, dateTo]);

  const hasActiveFilters = Boolean(
    searchQuery || jobFilter || statusFilter || dateFrom || dateTo
  );

  function clearFilters() {
    setSearchQuery("");
    setJobFilter("");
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
        text: `Deleted career application "${deleteTarget.id}" from "${deleteTarget.collectionName}".`,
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
            : "Failed to delete career application.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell
      title="Career Applications"
      subtitle="Review job applications submitted on the TechGajana Careers page"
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
            <p className="font-semibold">Error loading career applications</p>
            <p>{error}</p>
            <p className="text-xs mt-1">
              Collection queried: <code>{COLLECTIONS.careers}</code>
            </p>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="mb-6 rounded-2xl bg-white border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Filter className="h-4 w-4" />
            Search &amp; Filters
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search applicant name, email, phone, or role..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            aria-label="Filter by Applied Position"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Positions</option>
            {jobOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          {statusOptions.length > 0 && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by Status"
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              {statusOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From Date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To Date"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70">
          <p className="text-sm font-semibold text-slate-800">
            Showing {filtered.length} of {applications.length} applications
          </p>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="text-sm">Loading Career applications...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center px-4">
            <p className="text-sm font-medium text-slate-700">
              No matching career applications found.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Try clearing or adjusting your filters."
                : `No documents found in collection: ${COLLECTIONS.careers}`}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 bg-slate-50">
                  <th className="py-3 px-4 font-semibold">Applicant</th>
                  <th className="py-3 px-4 font-semibold">Applied Position</th>
                  <th className="py-3 px-4 font-semibold">Experience</th>
                  <th className="py-3 px-4 font-semibold">Resume</th>
                  <th className="py-3 px-4 font-semibold">Submitted</th>
                  <th className="py-3 px-4 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr
                    key={`${item.collectionName}:${item.id}`}
                    className="hover:bg-slate-50 align-top"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">
                        {item.applicantName}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {item.jobTitle}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {item.experience || "—"}
                    </td>

                    <td className="py-3.5 px-4 text-xs">
                      {item.resumeUrl ? (
                        <a
                          href={item.resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                        >
                          Open Resume
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Not provided</span>
                      )}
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
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="inline-flex items-center rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                          aria-label="Delete application"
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
      </div>

      <SubmissionDetailModal
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        onRequestDelete={(item) => {
          if (item.kind === "career") setDeleteTarget(item);
        }}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Career Application"
        description={
          deleteTarget
            ? `Permanently delete career application from "${deleteTarget.applicantName}" for "${deleteTarget.jobTitle}"?`
            : ""
        }
        documentId={deleteTarget?.id ?? ""}
        collectionName={deleteTarget?.collectionName ?? ""}
        deleting={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </AdminShell>
  );
}
