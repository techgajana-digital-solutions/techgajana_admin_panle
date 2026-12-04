"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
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
  type ServiceSubmission,
  deleteSubmissionDocument,
  fetchServiceSubmissions,
  formatDateTime,
} from "@/lib/submissions";

function getMainSelectionValue(item: ServiceSubmission): string {
  const raw = item.rawFields;
  const nested =
    raw.formData && typeof raw.formData === "object" && !Array.isArray(raw.formData)
      ? (raw.formData as Record<string, unknown>)
      : raw.form_data &&
          typeof raw.form_data === "object" &&
          !Array.isArray(raw.form_data)
        ? (raw.form_data as Record<string, unknown>)
        : null;

  const selectionKeys = [
    "servicePageName",
    "pageName",
    "page_name",
    "servicePage",
    "service_page",
    "pageTitle",
    "serviceInterest",
    "selectedService",
    "courseName",
    "course",
    "program",
    "programName",
    "topic",
    "solution",
    "domain",
    "areaOfInterest",
    "subject",
    "category",
    "page",
  ];

  for (const key of selectionKeys) {
    const topVal = raw[key];
    if (typeof topVal === "string" && topVal.trim()) {
      return topVal.trim();
    }
    if (nested) {
      const nestedVal = nested[key];
      if (typeof nestedVal === "string" && nestedVal.trim()) {
        return nestedVal.trim();
      }
    }
  }

  return "—";
}

function ServicesMonitoringContent() {
  const searchParams = useSearchParams();
  const initialService = searchParams.get("service") ?? "";
  const { user, loading: authLoading } = useAuth();

  const [submissions, setSubmissions] = useState<ServiceSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [serviceFilter, setServiceFilter] = useState(initialService);
  const [pageFilter, setPageFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedSubmission, setSelectedSubmission] =
    useState<AnySubmission | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ServiceSubmission | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchServiceSubmissions();
      setSubmissions(rows);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load Our Services submissions."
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

  const serviceOptions = useMemo(() => {
    return Array.from(new Set(submissions.map((s) => s.serviceName))).sort();
  }, [submissions]);

  const pageOptions = useMemo(() => {
    const scoped = serviceFilter
      ? submissions.filter((s) => s.serviceName === serviceFilter)
      : submissions;
    return Array.from(new Set(scoped.map((s) => s.pageName))).sort();
  }, [submissions, serviceFilter]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    return submissions.filter((s) => {
      if (serviceFilter && s.serviceName !== serviceFilter) return false;
      if (pageFilter && s.pageName !== pageFilter) return false;

      if (fromTime !== null || toTime !== null) {
        if (!s.submittedAt) return false;
        const t = s.submittedAt.getTime();
        if (fromTime !== null && t < fromTime) return false;
        if (toTime !== null && t > toTime) return false;
      }

      if (q) {
        const matchCore =
          s.customerName.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.serviceName.toLowerCase().includes(q) ||
          s.pageName.toLowerCase().includes(q) ||
          s.formName.toLowerCase().includes(q);
        if (!matchCore) return false;
      }

      return true;
    });
  }, [
    submissions,
    searchQuery,
    serviceFilter,
    pageFilter,
    dateFrom,
    dateTo,
  ]);

  const hasActiveFilters = Boolean(
    searchQuery ||
      serviceFilter ||
      pageFilter ||
      dateFrom ||
      dateTo
  );

  function clearFilters() {
    setSearchQuery("");
    setServiceFilter("");
    setPageFilter("");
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
        text: `Deleted submission "${deleteTarget.id}" from "${deleteTarget.collectionName}".`,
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
          err instanceof Error ? err.message : "Failed to delete submission.",
      });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell
      title="Our Services Submissions"
      subtitle="Monitor every submission identified by Service, Page, and Particular Form"
      actions={
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 disabled:opacity-60 transition cursor-pointer"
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
            <p className="font-semibold">Error loading service submissions</p>
            <p>{error}</p>
            <p className="text-xs mt-1">
              Collections queried: <code>{COLLECTIONS.services.join(", ")}</code>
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
              Clear all filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by customer name, email, or phone..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value);
              setPageFilter("");
            }}
            aria-label="Filter by Service Name"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Services</option>
            {serviceOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            value={pageFilter}
            onChange={(e) => {
              setPageFilter(e.target.value);
            }}
            aria-label="Filter by Service Page"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Service Pages</option>
            {pageOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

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

      {/* Results Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 bg-slate-50/90">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Service Submissions
            </h2>
            <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
              Showing {filtered.length} of {submissions.length}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="text-sm">Loading Our Services submissions...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center px-4">
            <p className="text-sm font-medium text-slate-700">
              No matching service submissions found.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasActiveFilters
                ? "Try clearing or adjusting your active filters."
                : `No documents found in: ${COLLECTIONS.services.join(", ")}`}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50/60">
                    <th className="py-3 px-4">Services</th>
                    <th className="py-3 px-4">Customer Details</th>
                    <th className="py-3 px-4">Submission Summary</th>
                    <th className="py-3 px-4 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((item) => {
                    const mainSelection = getMainSelectionValue(item);
                    return (
                      <tr
                        key={`${item.collectionName}:${item.id}`}
                        className="hover:bg-slate-50/80 transition-colors align-middle"
                      >
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                            {item.serviceName}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="text-sm font-semibold text-slate-900">
                            {item.customerName}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 max-w-xs">
                          <span className="text-xs font-medium text-slate-700 truncate block">
                            {mainSelection}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {formatDateTime(item.submittedAt)}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedSubmission(item)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-500" />
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-100 transition cursor-pointer"
                              aria-label="Delete submission"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((item) => {
                const mainSelection = getMainSelectionValue(item);
                return (
                  <div
                    key={`${item.collectionName}:${item.id}:mobile`}
                    className="p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                        {item.serviceName}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.customerName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {mainSelection}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatDateTime(item.submittedAt)}
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSubmission(item)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-100 cursor-pointer"
                          aria-label="Delete submission"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      <SubmissionDetailModal
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        onRequestDelete={(item) => {
          if (item.kind === "service") setDeleteTarget(item);
        }}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        description={
          deleteTarget
            ? `Permanently delete submission from "${deleteTarget.customerName}" (${deleteTarget.formName} on ${deleteTarget.pageName})?`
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

export default function ServicesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      }
    >
      <ServicesMonitoringContent />
    </Suspense>
  );
}
