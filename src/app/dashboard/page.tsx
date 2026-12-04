"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  Eye,
  Inbox,
  Layers,
  Loader2,
  RefreshCw,
  Trash2,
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
  type EventSubmission,
  type ServiceSubmission,
  deleteSubmissionDocument,
  fetchCareerSubmissions,
  fetchEventSubmissions,
  fetchServiceSubmissions,
  formatDateTime,
} from "@/lib/submissions";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [services, setServices] = useState<ServiceSubmission[]>([]);
  const [events, setEvents] = useState<EventSubmission[]>([]);
  const [careers, setCareers] = useState<CareerSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [selectedSubmission, setSelectedSubmission] =
    useState<AnySubmission | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnySubmission | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [serviceRows, eventRows, careerRows] = await Promise.all([
        fetchServiceSubmissions(),
        fetchEventSubmissions(),
        fetchCareerSubmissions(),
      ]);
      setServices(serviceRows);
      setEvents(eventRows);
      setCareers(careerRows);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to load submissions from Firestore.";
      setError(msg);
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

  const totalSubmissions = services.length + events.length + careers.length;

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of services) {
      map.set(item.serviceName, (map.get(item.serviceName) ?? 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [services]);

  const latestSubmissions = useMemo<AnySubmission[]>(() => {
    return [...services, ...events, ...careers]
      .sort((a, b) => {
        const tA = a.submittedAt?.getTime() ?? 0;
        const tB = b.submittedAt?.getTime() ?? 0;
        return tB - tA;
      })
      .slice(0, 10);
  }, [services, events, careers]);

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
      const msg =
        err instanceof Error ? err.message : "Failed to delete submission.";
      setDeleteTarget(null);
      setToast({ type: "error", text: msg });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AdminShell
      title="Dashboard Overview"
      subtitle="Live form submissions & career applications from TechGajana website"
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
          <div className="space-y-1">
            <p className="font-semibold">Unable to fetch Firestore data</p>
            <p>{error}</p>
            <p className="text-xs text-red-700">
              Configured collections — Services:{" "}
              <code>{COLLECTIONS.services.join(", ")}</code> | Events:{" "}
              <code>{COLLECTIONS.events}</code> | Careers:{" "}
              <code>{COLLECTIONS.careers}</code>
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Submissions
            </p>
            <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Inbox className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : totalSubmissions}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Services + events + career applications
          </p>
        </div>

        <Link
          href="/services"
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:border-indigo-300 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Our Services
            </p>
            <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Layers className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : services.length}
          </p>
          <p className="mt-1 text-xs text-indigo-600 font-medium inline-flex items-center gap-1">
            Monitor service forms <ArrowRight className="h-3 w-3" />
          </p>
        </Link>

        <Link
          href="/careers"
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:border-emerald-300 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Career Applications
            </p>
            <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Briefcase className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : careers.length}
          </p>
          <p className="mt-1 text-xs text-emerald-600 font-medium inline-flex items-center gap-1">
            View applicants <ArrowRight className="h-3 w-3" />
          </p>
        </Link>

        <Link
          href="/events"
          className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs hover:border-amber-300 transition block"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Event Enquiries
            </p>
            <div className="h-9 w-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CalendarDays className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {loading ? "—" : events.length}
          </p>
          <p className="mt-1 text-xs text-amber-600 font-medium inline-flex items-center gap-1">
            View event enquiries <ArrowRight className="h-3 w-3" />
          </p>
        </Link>
      </div>

      {/* Category-wise counts + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category-wise counts */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Category-wise Counts
            </h2>
            <Link
              href="/services"
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              View all
            </Link>
          </div>

          {loading ? (
            <div className="py-10 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : categoryCounts.length === 0 && careers.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No submissions recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {categoryCounts.map(([serviceName, count]) => (
                <Link
                  key={serviceName}
                  href={`/services?service=${encodeURIComponent(serviceName)}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-slate-50 transition"
                >
                  <span className="text-sm font-medium text-slate-800 truncate">
                    {serviceName}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {count}
                  </span>
                </Link>
              ))}
              <Link
                href="/careers"
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-slate-50 transition"
              >
                <span className="text-sm font-medium text-slate-800">
                  Career Applications
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {careers.length}
                </span>
              </Link>
            </div>
          )}
        </section>

        {/* Latest Submissions */}
        <section className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900">
              Latest Submissions &amp; Recent Activity
            </h2>
            <span className="text-xs text-slate-500">
              Most recent {latestSubmissions.length}
            </span>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : latestSubmissions.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No submissions found in Firestore.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Type / Origin</th>
                    <th className="py-2.5 pr-4 font-semibold">Contact</th>
                    <th className="py-2.5 pr-4 font-semibold">Date</th>
                    <th className="py-2.5 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestSubmissions.map((item) => (
                    <tr key={`${item.collectionName}:${item.id}`} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        {item.kind === "service" ? (
                          <div>
                            <span className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                              {item.serviceName}
                            </span>
                            <div className="mt-1 text-xs font-medium text-slate-800">
                              {item.formName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Page: {item.pageName}
                            </div>
                          </div>
                        ) : item.kind === "event" ? (
                          <div>
                            <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              Event
                            </span>
                            <div className="mt-1 text-xs font-medium text-slate-800">
                              {item.eventName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Page: {item.pageName}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              Career
                            </span>
                            <div className="mt-1 text-xs font-medium text-slate-800">
                              {item.jobTitle}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">
                          {item.kind === "service"
                            ? item.customerName
                            : item.kind === "event"
                              ? item.attendeeName
                              : item.applicantName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.email || item.phone || "No contact info"}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(item.submittedAt)}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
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
                            aria-label="Delete submission"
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
      </div>

      <SubmissionDetailModal
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        onRequestDelete={(item) => setDeleteTarget(item)}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        description={
          deleteTarget
            ? `Are you sure you want to permanently delete this ${
                deleteTarget.kind === "service"
                  ? "service form submission"
                  : "career application"
              }?`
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
