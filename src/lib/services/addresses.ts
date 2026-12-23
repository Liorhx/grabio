import crypto from "crypto";
import { connectDB } from "@/lib/db/connect";
import {
  GuestSession,
  type ISavedGuestAddress,
} from "@/models/GuestSession";
import { sanitizeText } from "@/lib/security/sanitize";
import type { SavedAddressDTO, ShippingAddressDTO } from "@/types";

const MAX_SAVED_ADDRESSES = 5;

function serializeAddress(doc: ISavedGuestAddress): SavedAddressDTO {
  return {
    addressId: doc.addressId,
    fullName: doc.fullName,
    phone: doc.phone,
    pincode: doc.pincode,
    state: doc.state,
    city: doc.city,
    houseNumber: doc.houseNumber,
    street: doc.street,
    landmark: doc.landmark || "",
    deliveryInstructions: doc.deliveryInstructions || "",
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
  };
}

export async function getGuestAddresses(
  guestId: string
): Promise<SavedAddressDTO[]> {
  await connectDB();
  const session = await GuestSession.findOne({ guestId })
    .select("savedAddresses")
    .lean();

  if (!session || !Array.isArray(session.savedAddresses)) {
    return [];
  }

  return session.savedAddresses.map(serializeAddress);
}

export async function saveGuestAddress(
  guestId: string,
  input: ShippingAddressDTO
): Promise<{ addresses: SavedAddressDTO[]; savedAddress: SavedAddressDTO }> {
  await connectDB();

  const clean: Omit<ISavedGuestAddress, "addressId" | "createdAt"> = {
    fullName: sanitizeText(input.fullName, 100),
    phone: input.phone,
    pincode: input.pincode,
    state: sanitizeText(input.state, 80),
    city: sanitizeText(input.city, 80),
    houseNumber: sanitizeText(input.houseNumber, 160),
    street: sanitizeText(input.street, 200),
    landmark: sanitizeText(input.landmark ?? "", 160),
    deliveryInstructions: sanitizeText(input.deliveryInstructions ?? "", 300),
  };

  const session = await GuestSession.findOne({ guestId });
  if (!session) {
    throw new Error("Guest session not found");
  }

  const existingList = session.savedAddresses || [];
  const duplicate = existingList.find(
    (addr) =>
      addr.phone === clean.phone &&
      addr.pincode === clean.pincode &&
      addr.houseNumber.toLowerCase() === clean.houseNumber.toLowerCase() &&
      addr.street.toLowerCase() === clean.street.toLowerCase()
  );

  const entry: ISavedGuestAddress = {
    addressId: duplicate?.addressId || `addr_${crypto.randomUUID()}`,
    ...clean,
    createdAt: new Date(),
  };

  const remaining = existingList.filter(
    (addr) => addr.addressId !== entry.addressId
  );

  session.savedAddresses = [entry, ...remaining].slice(0, MAX_SAVED_ADDRESSES);
  await session.save();

  return {
    addresses: session.savedAddresses.map(serializeAddress),
    savedAddress: serializeAddress(entry),
  };
}

export async function deleteGuestAddress(
  guestId: string,
  addressId: string
): Promise<SavedAddressDTO[]> {
  await connectDB();
  const session = await GuestSession.findOne({ guestId });
  if (!session) return [];

  session.savedAddresses = (session.savedAddresses || []).filter(
    (addr) => addr.addressId !== addressId
  );
  await session.save();

  return session.savedAddresses.map(serializeAddress);
}
