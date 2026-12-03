"use client";

import React from "react";
import Link from "next/link";
import {
  Calendar,
  ExternalLink,
  FileText,
  Info,
  Mail,
  Phone,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  type AnySubmission,
  formatDateTime,
  formatFieldLabel,
  formatFieldValue,
} from "@/lib/submissions";

function isHttpUrl(val: unknown): val is string {
  return (
    typeof val === "string" &&
    (val.startsWith("https://") || val.startsWith("http://"))
  );
}

function getStringField(
  raw: Record<string, unknown>,
  keys: string[]
): string {
  for (const key of keys) {
    const val = raw[key];
    if (typeof val === "string" && val.trim()) {
      return val.trim();
    }
  }
  return "";
}

function formatReadableValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) {
    const items = value
      .map((item) => formatReadableValue(item))
      .filter((v) => v !== "—");
    return items.length > 0 ? items.join(", ") : "—";
  }
  if (typeof value === "object" && !(value instanceof Date)) {
    const record = value as Record<string, unknown>;
    if ("seconds" in record && typeof record.seconds === "number") {
      return formatDateTime(new Date(record.seconds * 1000));
    }
    const parts = Object.entries(record)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${formatFieldLabel(k)}: ${formatReadableValue(v)}`);
    return parts.length > 0 ? parts.join("\n") : "—";
  }
  return formatFieldValue(value);
}

const EXCLUDED_FORM_KEYS = new Set([
  "enquiryId",
  "submissionId",
  "applicationId",
  "submissionType",
  "department",
  "serviceName",
  "service_name",
  "servicePageName",
  "servicePageSlug",
  "pageName",
  "page_name",
  "pageUrl",
  "url",
  "status",
  "submissionStatus",
  "applicationStatus",
  "state",
  "createdAt",
  "created_at",
  "submittedAt",
  "submitted_at",
  "timestamp",
  "date",
  "appliedAt",
  "applied_at",
  "customerName",
  "customer_name",
  "attendeeName",
  "attendee_name",
  "applicantName",
  "applicant_name",
  "fullName",
  "full_name",
  "name",
  "clientName",
  "contactName",
  "email",
  "emailAddress",
  "email_address",
  "customerEmail",
  "workEmail",
  "phone",
  "phoneNumber",
  "phone_number",
  "mobile",
  "mobileNumber",
  "mobile_number",
  "contactNumber",
  "whatsapp",
  "formData",
  "form_data",
]);

function buildSubmittedFormEntries(
  rawFields: Record<string, unknown>
): Array<{ key: string; label: string; value: unknown }> {
  const result: Array<{ key: string; label: string; value: unknown }> = [];
  const seen = new Set<string>();

  const addEntry = (key: string, value: unknown, prefix = "") => {
    if (EXCLUDED_FORM_KEYS.has(key) || seen.has(key)) return;
    if (value === null || value === undefined || value === "") return;
    seen.add(key);
    result.push({
      key: `${prefix}${key}`,
      label: formatFieldLabel(key),
      value,
    });
  };

  const nested = rawFields.formData ?? rawFields.form_data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    for (const [k, v] of Object.entries(nested as Record<string, unknown>)) {
      addEntry(k, v, "formData.");
    }
  }

  for (const [k, v] of Object.entries(rawFields)) {
    addEntry(k, v);
  }

  return result;
}

function getStatusBadgeClasses(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === "new") {
    return "bg-sky-50 text-sky-700 ring-sky-600/20";
  }
  if (
    normalized === "resolved" ||
    normalized === "completed" ||
    normalized === "closed"
  ) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20";
  }
  if (normalized === "pending" || normalized === "in progress") {
    return "bg-amber-50 text-amber-700 ring-amber-600/20";
  }
  return "bg-slate-100 text-slate-700 ring-slate-500/20";
}

function getCategoryLabel(submission: AnySubmission): string {
  if (submission.kind === "service") return submission.serviceName;
  if (submission.kind === "event") return submission.eventName;
  return submission.jobTitle;
}

function getCustomerName(submission: AnySubmission): string {
  if (submission.kind === "service") return submission.customerName;
  if (submission.kind === "event") return submission.attendeeName;
  return submission.applicantName;
}

export function SubmissionDetailContent({
  submission,
  onRequestDelete,
}: {
  submission: AnySubmission;
  onRequestDelete?: () => void;
}) {
  const formEntries = buildSubmittedFormEntries(submission.rawFields);
  const customerName = getCustomerName(submission);
  const categoryLabel = getCategoryLabel(submission);
  const pageUrl = getStringField(submission.rawFields, ["pageUrl", "url"]);
  const enquiryId =
    getStringField(submission.rawFields, [
      "enquiryId",
      "submissionId",
      "applicationId",
    ]) || submission.id;

  return (
    <div className="space-y-5">
      {/* Section A: Customer Information */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center gap-2">
          <User className="h-4 w-4 text-indigo-600" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            {submission.kind === "career"
              ? "Applicant Information"
              : "Customer Information"}
          </h3>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {submission.kind === "career" ? "Applicant Name" : "Customer Name"}
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {customerName}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Email
            </p>
            {submission.email ? (
              <a
                href={`mailto:${submission.email}`}
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:underline break-all"
              >
                <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                {submission.email}
              </a>
            ) : (
              <p className="mt-1 text-sm text-slate-400">Not provided</p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Phone
            </p>
            {submission.phone ? (
              <a
                href={`tel:${submission.phone}`}
                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 hover:text-indigo-600"
              >
                <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                {submission.phone}
              </a>
            ) : (
              <p className="mt-1 text-sm text-slate-400">Not provided</p>
            )}
          </div>
        </div>
      </section>

      {/* Section B: Submitted Form Information */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-indigo-600" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Submitted Form Information
            </h3>
          </div>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
            {formEntries.length} {formEntries.length === 1 ? "field" : "fields"}
          </span>
        </div>

        {formEntries.length === 0 ? (
          <div className="p-4 text-sm text-slate-500">
            No additional form fields were submitted.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {formEntries.map((entry) => {
              const formatted = formatReadableValue(entry.value);
              const isLongText =
                formatted.length > 80 || formatted.includes("\n");
              return (
                <div
                  key={entry.key}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4 px-4 py-3"
                >
                  <div className="text-xs font-semibold text-slate-600 pt-0.5">
                    {entry.label}
                  </div>
                  <div
                    className={`sm:col-span-2 text-sm text-slate-900 break-words ${
                      isLongText ? "whitespace-pre-wrap leading-relaxed" : ""
                    }`}
                  >
                    {isHttpUrl(entry.value) ? (
                      <a
                        href={entry.value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-indigo-600 hover:underline font-medium break-all"
                      >
                        {entry.value}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      formatted
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section C: Submission Information */}
      <section className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-indigo-600" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
              Submission Information
            </h3>
          </div>
          {onRequestDelete && (
            <button
              type="button"
              onClick={onRequestDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 transition cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Submission
            </button>
          )}
        </div>

        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {submission.kind === "service"
                ? "Service Category"
                : submission.kind === "event"
                  ? "Event"
                  : "Applied Position"}
            </p>
            <p className="mt-1">
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                {categoryLabel}
              </span>
            </p>
          </div>

          {submission.kind !== "career" && (
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {submission.kind === "service"
                  ? "Service Page Name"
                  : "Page Name"}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {submission.pageName}
              </p>
            </div>
          )}

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Submission Date &amp; Time
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900">
              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              {formatDateTime(submission.submittedAt)}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Status
            </p>
            <p className="mt-1">
              {submission.status ? (
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${getStatusBadgeClasses(
                    submission.status
                  )}`}
                >
                  {submission.status}
                </span>
              ) : (
                <span className="text-sm text-slate-400">—</span>
              )}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Enquiry ID
            </p>
            <p className="mt-1 text-xs font-mono font-medium text-slate-700 break-all">
              {enquiryId}
            </p>
          </div>

          {pageUrl && (
            <div className="sm:col-span-2 lg:col-span-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Page URL
              </p>
              {isHttpUrl(pageUrl) ? (
                <a
                  href={pageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:underline break-all"
                >
                  {pageUrl}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              ) : (
                <p className="mt-1 text-xs font-medium text-slate-700 break-all">
                  {pageUrl}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function SubmissionDetailModal({
  submission,
  onClose,
  onRequestDelete,
}: {
  submission: AnySubmission | null;
  onClose: () => void;
  onRequestDelete: (submission: AnySubmission) => void;
}) {
  if (!submission) return null;

  const detailHref = `/submissions/${encodeURIComponent(
    submission.collectionName
  )}/${encodeURIComponent(submission.id)}`;
  const categoryLabel = getCategoryLabel(submission);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-slate-50 shadow-2xl border border-slate-200 overflow-hidden"
      >
        <div className="flex items-start sm:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-white">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-bold text-slate-900">
                Submission Details
              </h2>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
                {categoryLabel}
              </span>
            </div>
            {submission.kind !== "career" && (
              <p className="text-xs text-slate-500">{submission.pageName}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={detailHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition"
            >
              Open Full Page
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
              aria-label="Close detail modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <SubmissionDetailContent
            submission={submission}
            onRequestDelete={() => onRequestDelete(submission)}
          />
        </div>
      </div>
    </div>
  );
}
