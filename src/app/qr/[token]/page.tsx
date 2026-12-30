import { VerificationView } from "@/components/VerificationView";
import { extractRouteToken } from "@/lib/qr-token";

export const dynamic = "force-dynamic";

interface QrVerificationPageProps {
  params: Promise<{
    token: string;
  }>;
}

export default async function QrVerificationPage({
  params,
}: QrVerificationPageProps) {
  const { token: rawToken } = await params;
  const validatedToken = extractRouteToken(rawToken);

  return <VerificationView token={validatedToken} />;
}
