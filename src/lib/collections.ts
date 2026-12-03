function parseCollectionList(raw: string | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  const parsed = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : fallback;
}

export const COLLECTIONS = {
  services: parseCollectionList(process.env.NEXT_PUBLIC_SERVICES_COLLECTIONS, [
    "digital_transformation_enquiries",
    "live_mentorship_course_enquiries",
    "research_publishing_enquiries",
  ]),
  events:
    process.env.NEXT_PUBLIC_EVENTS_COLLECTION?.trim() || "event_enquiries",
  careers:
    process.env.NEXT_PUBLIC_CAREER_COLLECTION?.trim() || "career_applications",
};
