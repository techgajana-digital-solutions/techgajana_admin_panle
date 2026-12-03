import { requireAdminRequest } from "@/lib/serverAdminAuth";

export async function GET(request: Request) {
  const result = await requireAdminRequest(request);

  if (!result.authorized) {
    return Response.json(
      {
        authorized: false,
        error: result.error,
      },
      { status: result.status }
    );
  }

  return Response.json({
    authorized: true,
    uid: result.uid,
    email: result.email ?? null,
    claims: {
      admin: true,
    },
  });
}
