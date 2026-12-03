"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/context/AuthContext";
import { DeleteConfirmModal } from "@/components/DeleteConfirmModal";
import { StatusToast, type ToastMessage } from "@/components/StatusToast";
import { SubmissionDetailContent } from "@/components/SubmissionDetailModal";
import {
  type AnySubmission,
  deleteSubmissionDocument,
  fetchSubmissionById,
} from "@/lib/submissions";

function SubmissionDetailPageContent() {
  const params = useParams<{ collection: string; id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const collectionName = decodeURIComponent(params.collection ?? "");
  const docId = decodeURIComponent(params.id ?? "");

  const [submission, setSubmission] = useState<AnySubmission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadSubmission = useCallback(async () => {
    if (!collectionName || !docId) {
      setError("Invalid submission URL.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const found = await fetchSubmissionById(collectionName, docId);
      if (!found) {
        setError("Submission not found. It may have been deleted.");
      }
      setSubmission(found);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load submission."
      );
    } finally {
      setLoading(false);
    }
  }, [collectionName, docId]);

  useEffect(() => {
    if (authLoading || !user) return;
    const timer = setTimeout(() => {
      void loadSubmission();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, user, loadSubmission]);

  async function handleConfirmDelete() {
    if (!submission) return;
    setDeleting(true);
    try {
      await deleteSubmissionDocument(submission.collectionName, submission.id);
      const backHref =
        submission.kind === "career"
          ? "/careers"
          : submission.kind === "event"
            ? "/events"
            : "/services";
      router.replace(backHref);
    } catch (err) {
      setToast({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to delete submission.",
      });
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const backHref =
    submission?.kind === "career"
      ? "/careers"
      : submission?.kind === "event"
        ? "/events"
        : "/services";
  const backLabel =
    submission?.kind === "career"
      ? "Careers"
      : submission?.kind === "event"
        ? "Events"
        : "Our Services";
  const headerSubtitle = submission
    ? submission.kind === "service"
      ? `${submission.serviceName} · ${submission.pageName}`
      : submission.kind === "event"
        ? `${submission.eventName} · ${submission.pageName}`
        : submission.jobTitle
    : "Inspect complete submitted information";

  return (
    <AdminShell
      title="Submission Details"
      subtitle={headerSubtitle}
      actions={
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {backLabel}
        </Link>
      }
    >
      <StatusToast toast={toast} onDismiss={() => setToast(null)} />

      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs text-slate-500"
      >
        <Link href="/dashboard" className="hover:text-slate-800">
          Dashboard
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <Link href={backHref} className="hover:text-slate-800">
          {backLabel}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
        <span className="font-medium text-slate-800">Submission Details</span>
      </nav>

      {loading ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-16 flex flex-col items-center gap-3 text-slate-500 shadow-xs">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p className="text-sm">Loading submission details...</p>
        </div>
      ) : error || !submission ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to display submission</p>
            <p>{error || "Document does not exist."}</p>
          </div>
        </div>
      ) : (
        <SubmissionDetailContent
          submission={submission}
          onRequestDelete={() => setConfirmDelete(true)}
        />
      )}

      <DeleteConfirmModal
        open={confirmDelete}
        description="Are you sure you want to permanently delete this submission?"
        documentId={submission?.id ?? ""}
        collectionName={submission?.collectionName ?? ""}
        deleting={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => !deleting && setConfirmDelete(false)}
      />
    </AdminShell>
  );
}

export default function SubmissionDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      }
    >
      <SubmissionDetailPageContent />
    </Suspense>
  );
}
