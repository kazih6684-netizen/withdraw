import {
  collection,
  db,
  getDocs,
  limit,
  query,
  where,
  writeBatch,
} from '../lib/firebase';
import type { QueryConstraint } from 'firebase/firestore';
import { removeLocalBiometricCredential } from './biometrics';

const DELETE_BATCH_LIMIT = 400;

export type RequestTypeScope = 'seat_booking' | 'sure_shot' | 'withdraw';

/**
 * Deletes requests matching the provided type/status scope across the entire collection
 * using paginated write batches so large collections clear reliably.
 */
export async function clearRequestsByScope(options: {
  type?: RequestTypeScope;
  status?: string;
} = {}): Promise<number> {
  const { type, status } = options;
  let totalDeleted = 0;

  while (true) {
    const constraints: QueryConstraint[] = [];
    if (type) constraints.push(where('type', '==', type));
    if (status) constraints.push(where('status', '==', status));
    constraints.push(limit(DELETE_BATCH_LIMIT));

    const snap = await getDocs(query(collection(db, 'requests'), ...constraints));
    if (snap.empty) break;

    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    totalDeleted += snap.size;

    if (snap.size < DELETE_BATCH_LIMIT) break;
  }

  // Legacy withdrawal records may omit `type`; remove them when clearing withdrawals
  if (type === 'withdraw') {
    while (true) {
      const snap = await getDocs(query(collection(db, 'requests'), limit(DELETE_BATCH_LIMIT)));
      if (snap.empty) break;

      const legacyMatches = snap.docs.filter((d) => {
        const data = d.data();
        const isLegacyWithdraw = !data.type;
        if (!isLegacyWithdraw) return false;
        if (status && data.status !== status) return false;
        return true;
      });

      if (legacyMatches.length === 0) break;

      const batch = writeBatch(db);
      legacyMatches.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      totalDeleted += legacyMatches.length;

      if (legacyMatches.length < DELETE_BATCH_LIMIT) break;
    }
  }

  return totalDeleted;
}

/**
 * Deletes team members matching an optional role filter in batches and clears
 * any local biometric credentials associated with removed IDs.
 */
export async function clearTeamMembersByRole(role?: 'leader' | 'trainer'): Promise<number> {
  let totalDeleted = 0;

  while (true) {
    const constraints: QueryConstraint[] = [];
    if (role) constraints.push(where('role', '==', role));
    constraints.push(limit(DELETE_BATCH_LIMIT));

    const snap = await getDocs(query(collection(db, 'teamMembers'), ...constraints));
    if (snap.empty) break;

    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.delete(d.ref);
      removeLocalBiometricCredential('member', d.id);
    });
    await batch.commit();
    totalDeleted += snap.size;

    if (snap.size < DELETE_BATCH_LIMIT) break;
  }

  return totalDeleted;
}
