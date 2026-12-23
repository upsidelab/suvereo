import { readStored, writeStored } from "@/lib/storage.ts";

const keyOf = (dataSetId: number, email: string) => `suvereo.get-started-hidden-${dataSetId}-${email}`;

/** Someone hid the card, or did every step of it. */
export const isCardHidden = (dataSetId: number, email: string) => readStored(keyOf(dataSetId, email)) !== null;

export const hideCard = (dataSetId: number, email: string) => writeStored(keyOf(dataSetId, email), "true");
