import { notFound } from "next/navigation";
import { getLanding } from "@/app/lib/landing-store";
import { GeneratedLanding } from "@/app/components/GeneratedLanding";

interface Props {
  params: Promise<{ id: string }>;
}

// The whole page depends on the stored landing, and this keeps real 404s.
export const instant = false;

export default async function LandingPage({ params }: Props) {
  const { id } = await params;
  const landing = await getLanding(id);
  if (!landing) notFound();
  const { content, html } = landing;

  if (html) {
    return (
      <div className="h-dvh flex flex-col">
        <iframe
          src={`/l/${id}/site`}
          title={content.product_name}
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          className="flex-1 w-full border-0"
        />
      </div>
    );
  }

  return <GeneratedLanding content={content} id={id} />;
}
