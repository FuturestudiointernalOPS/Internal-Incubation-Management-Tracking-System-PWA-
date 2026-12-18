"use client";

import { useParams } from "next/navigation";
import VentureDataRoomLink from "@/components/shared/ventures/console/data-room/VentureDataRoomLink";

/**
 * SUPER ADMIN → one Venture → Data Room.
 *
 * The same screen as the staff tab: the room's name and ONE door, the link to
 * where this Venture's information is kept. It is the same component reading the
 * same stored link, so a link set on one side is the link shown on the other.
 *
 * The document catalogue stays in the founder workspace and the investor's
 * diligence view.
 */
export default function VentureDataRoomView() {
  const { id } = useParams();

  return (
    <div className="pb-16">
      <VentureDataRoomLink ventureId={id} />
    </div>
  );
}
