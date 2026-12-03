import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  Timestamp,
} from "firebase/firestore";
import { COLLECTIONS } from "./collections";
import { getFirebaseDb } from "./firebase";

export type SubmissionKind = "service" | "event" | "career";

export interface ServiceSubmission {
  id: string;
  kind: "service";
  collectionName: string;
  serviceName: string;
  pageName: string;
  formName: string;
  customerName: string;
  email: string;
  phone: string;
  status: string;
  submittedAt: Date | null;
  rawFields: Record<string, unknown>;
}

export interface EventSubmission {
  id: string;
  kind: "event";
  collectionName: string;
  eventName: string;
  pageName: string;
  formName: string;
  attendeeName: string;
  email: string;
  phone: string;
  organization: string;
  status: string;
  submittedAt: Date | null;
  rawFields: Record<string, unknown>;
}

export interface CareerSubmission {
  id: string;
  kind: "career";
  collectionName: string;
  applicantName: string;
  email: string;
  phone: string;
  jobTitle: string;
  experience: string;
  resumeUrl: string;
  status: string;
  submittedAt: Date | null;
  rawFields: Record<string, unknown>;
}

export type AnySubmission =
  | ServiceSubmission
  | EventSubmission
  | CareerSubmission;

function getNestedFormData(
  data: Record<string, unknown>
): Record<string, unknown> | null {
  const nested = data.formData ?? data.form_data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return nested as Record<string, unknown>;
  }
  return null;
}

function pickStringFromRecord(
  record: Record<string, unknown>,
  keys: string[]
): string {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === "number") {
      return String(val);
    }
  }
  return "";
}

function pickString(data: Record<string, unknown>, keys: string[]): string {
  const topLevel = pickStringFromRecord(data, keys);
  if (topLevel) return topLevel;
  const nested = getNestedFormData(data);
  return nested ? pickStringFromRecord(nested, keys) : "";
}

function pickName(data: Record<string, unknown>, keys: string[]): string {
  const direct = pickString(data, keys);
  if (direct) return direct;
  const first = pickString(data, ["firstName", "first_name"]);
  const last = pickString(data, ["lastName", "last_name"]);
  return [first, last].filter(Boolean).join(" ").trim();
}

export function parseFirestoreDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (
    typeof value === "object" &&
    value !== null &&
    "seconds" in value &&
    typeof (value as { seconds: unknown }).seconds === "number"
  ) {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function pickDate(data: Record<string, unknown>): Date | null {
  const dateKeys = [
    "submittedAt",
    "submitted_at",
    "createdAt",
    "created_at",
    "timestamp",
    "date",
    "appliedAt",
    "applied_at",
  ];
  const nested = getNestedFormData(data);
  for (const key of dateKeys) {
    const parsed = parseFirestoreDate(data[key]);
    if (parsed) return parsed;
    if (nested) {
      const nestedParsed = parseFirestoreDate(nested[key]);
      if (nestedParsed) return nestedParsed;
    }
  }
  return null;
}

const SERVICE_COLLECTION_LABELS: Record<string, string> = {
  digital_transformation_enquiries: "Digital Transformation",
  live_mentorship_course_enquiries: "Live Mentorship Course",
  research_publishing_enquiries: "Research Publishing",
};

function humanizeIdentifier(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

export function normalizeServiceSubmission(
  id: string,
  collectionName: string,
  data: Record<string, unknown>
): ServiceSubmission {
  const defaultServiceLabel =
    SERVICE_COLLECTION_LABELS[collectionName] ||
    humanizeIdentifier(collectionName);

  const serviceName =
    pickString(data, [
      "serviceName",
      "service_name",
      "department",
      "service",
      "serviceTitle",
      "serviceCategory",
      "category",
    ]) || defaultServiceLabel;

  const pageName =
    pickString(data, [
      "servicePageName",
      "pageName",
      "page_name",
      "servicePage",
      "service_page",
      "page",
      "pageTitle",
      "sourcePage",
      "source_page",
      "route",
      "pagePath",
      "pageUrl",
      "url",
    ]) || `${serviceName} Page`;

  const formName =
    pickString(data, [
      "formName",
      "form_name",
      "formTitle",
      "form_title",
      "formType",
      "form_type",
      "formId",
      "form_id",
      "form",
      "inquiryType",
      "subject",
    ]) || `${humanizeIdentifier(collectionName)} Form`;

  const customerName =
    pickName(data, [
      "customerName",
      "customer_name",
      "fullName",
      "full_name",
      "name",
      "clientName",
      "contactName",
      "userName",
    ]) || "Unnamed Customer";

  const email = pickString(data, [
    "email",
    "emailAddress",
    "email_address",
    "customerEmail",
    "workEmail",
  ]);

  const phone = pickString(data, [
    "phone",
    "phoneNumber",
    "phone_number",
    "mobile",
    "mobileNumber",
    "mobile_number",
    "contactNumber",
    "whatsapp",
  ]);

  const status = pickString(data, ["status", "submissionStatus", "state"]);

  return {
    id,
    kind: "service",
    collectionName,
    serviceName,
    pageName,
    formName,
    customerName,
    email,
    phone,
    status,
    submittedAt: pickDate(data),
    rawFields: data,
  };
}

export function normalizeCareerSubmission(
  id: string,
  collectionName: string,
  data: Record<string, unknown>
): CareerSubmission {
  const applicantName =
    pickName(data, [
      "applicantName",
      "applicant_name",
      "fullName",
      "full_name",
      "name",
      "candidateName",
    ]) || "Unnamed Applicant";

  const email = pickString(data, ["email", "emailAddress", "email_address"]);
  const phone = pickString(data, [
    "phone",
    "phoneNumber",
    "phone_number",
    "mobile",
    "mobileNumber",
    "contactNumber",
  ]);
  const jobTitle =
    pickString(data, [
      "jobTitle",
      "job_title",
      "appliedPosition",
      "applied_position",
      "position",
      "role",
      "jobRole",
      "opening",
    ]) || "Unspecified Position";
  const experience = pickString(data, [
    "experience",
    "yearsOfExperience",
    "years_of_experience",
    "totalExperience",
    "workExperience",
  ]);
  const resumeUrl = pickString(data, [
    "resumeUrl",
    "resume_url",
    "resumeLink",
    "resume",
    "cvUrl",
    "cv_url",
    "cv",
    "fileUrl",
  ]);
  const status = pickString(data, ["status", "applicationStatus", "state"]);

  return {
    id,
    kind: "career",
    collectionName,
    applicantName,
    email,
    phone,
    jobTitle,
    experience,
    resumeUrl,
    status,
    submittedAt: pickDate(data),
    rawFields: data,
  };
}

export function normalizeEventSubmission(
  id: string,
  collectionName: string,
  data: Record<string, unknown>
): EventSubmission {
  const eventName =
    pickString(data, [
      "eventName",
      "event_name",
      "eventTitle",
      "event_title",
      "event",
      "programName",
      "workshopName",
      "webinarName",
      "title",
      "subject",
    ]) || "Event Enquiry";

  const pageName =
    pickString(data, [
      "pageName",
      "page_name",
      "sourcePage",
      "source_page",
      "page",
      "pageTitle",
      "route",
      "pagePath",
      "pageUrl",
      "url",
    ]) || "Events Page";

  const formName =
    pickString(data, [
      "formName",
      "form_name",
      "formTitle",
      "form_title",
      "formType",
      "form_type",
      "formId",
      "form_id",
      "form",
      "inquiryType",
    ]) || "Event Enquiry Form";

  const attendeeName =
    pickName(data, [
      "attendeeName",
      "attendee_name",
      "participantName",
      "customerName",
      "customer_name",
      "fullName",
      "full_name",
      "name",
      "contactName",
    ]) || "Unnamed Attendee";

  const email = pickString(data, [
    "email",
    "emailAddress",
    "email_address",
    "workEmail",
  ]);
  const phone = pickString(data, [
    "phone",
    "phoneNumber",
    "phone_number",
    "mobile",
    "mobileNumber",
    "mobile_number",
    "contactNumber",
    "whatsapp",
  ]);
  const organization = pickString(data, [
    "organization",
    "company",
    "companyName",
    "institution",
    "college",
    "affiliation",
  ]);
  const status = pickString(data, ["status", "submissionStatus", "state"]);

  return {
    id,
    kind: "event",
    collectionName,
    eventName,
    pageName,
    formName,
    attendeeName,
    email,
    phone,
    organization,
    status,
    submittedAt: pickDate(data),
    rawFields: data,
  };
}

export async function fetchServiceSubmissions(): Promise<ServiceSubmission[]> {
  const db = getFirebaseDb();
  const snapshots = await Promise.all(
    COLLECTIONS.services.map(async (colName) => ({
      colName,
      snap: await getDocs(collection(db, colName)),
    }))
  );

  const results: ServiceSubmission[] = [];
  for (const { colName, snap } of snapshots) {
    snap.forEach((docSnap) => {
      results.push(
        normalizeServiceSubmission(
          docSnap.id,
          colName,
          docSnap.data() as Record<string, unknown>
        )
      );
    });
  }

  return results.sort((a, b) => {
    const tA = a.submittedAt?.getTime() ?? 0;
    const tB = b.submittedAt?.getTime() ?? 0;
    return tB - tA;
  });
}

export async function fetchEventSubmissions(): Promise<EventSubmission[]> {
  const db = getFirebaseDb();
  const colName = COLLECTIONS.events;
  const snap = await getDocs(collection(db, colName));
  const results: EventSubmission[] = [];

  snap.forEach((docSnap) => {
    results.push(
      normalizeEventSubmission(
        docSnap.id,
        colName,
        docSnap.data() as Record<string, unknown>
      )
    );
  });

  return results.sort((a, b) => {
    const tA = a.submittedAt?.getTime() ?? 0;
    const tB = b.submittedAt?.getTime() ?? 0;
    return tB - tA;
  });
}

export async function fetchCareerSubmissions(): Promise<CareerSubmission[]> {
  const db = getFirebaseDb();
  const colName = COLLECTIONS.careers;
  const snap = await getDocs(collection(db, colName));
  const results: CareerSubmission[] = [];

  snap.forEach((docSnap) => {
    results.push(
      normalizeCareerSubmission(
        docSnap.id,
        colName,
        docSnap.data() as Record<string, unknown>
      )
    );
  });

  return results.sort((a, b) => {
    const tA = a.submittedAt?.getTime() ?? 0;
    const tB = b.submittedAt?.getTime() ?? 0;
    return tB - tA;
  });
}

export async function fetchSubmissionById(
  collectionName: string,
  id: string
): Promise<AnySubmission | null> {
  const db = getFirebaseDb();
  const docSnap = await getDoc(doc(db, collectionName, id));
  if (!docSnap.exists()) return null;

  const data = docSnap.data() as Record<string, unknown>;
  if (collectionName === COLLECTIONS.careers) {
    return normalizeCareerSubmission(docSnap.id, collectionName, data);
  }
  if (collectionName === COLLECTIONS.events) {
    return normalizeEventSubmission(docSnap.id, collectionName, data);
  }
  return normalizeServiceSubmission(docSnap.id, collectionName, data);
}

/**
 * Deletes only the single selected Firestore document.
 */
export async function deleteSubmissionDocument(
  collectionName: string,
  id: string
): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, collectionName, id));
}

export function formatDateTime(date: Date | null): string {
  if (!date) return "N/A";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (value instanceof Timestamp) return formatDateTime(value.toDate());
  if (value instanceof Date) return formatDateTime(value);
  if (
    typeof value === "object" &&
    value !== null &&
    "seconds" in value &&
    typeof (value as { seconds: unknown }).seconds === "number"
  ) {
    return formatDateTime(new Date((value as { seconds: number }).seconds * 1000));
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    return value.map((item) => formatFieldValue(item)).join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value, null, 2);
  }
  return String(value);
}

export function formatFieldLabel(key: string): string {
  return humanizeIdentifier(key);
}
