import { EVENTS, EVENT_BY_ID, type EventId } from "@/lib/events";
import EventClient from "./EventClient";

export function generateStaticParams() {
  return EVENTS.map((e) => ({ id: e.id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const e = EVENT_BY_ID[id as EventId];
  const title = e ? `${e.name} · מתנות מודפסות · Unit 3D` : "אירועים · Unit 3D";
  return { title, description: e?.lead ?? "", alternates: { canonical: `/event/${id}/` } };
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  return <EventClient id={id as EventId} />;
}
