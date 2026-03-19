import admin from "firebase-admin";
import { initFirebase } from "./index.js";

export interface VerifiedUser {
  uid: string;
  email: string;
  tenantId: string;
}

/**
 * Verifies a Firebase ID token and looks up the user's tenantId from Firestore.
 * Throws if token is invalid, user not found, or user has no tenantId.
 */
export async function verifyTokenAndGetTenant(
  idToken: string
): Promise<VerifiedUser> {
  initFirebase();

  const decodedToken = await admin.auth().verifyIdToken(idToken);
  const uid = decodedToken.uid;
  const email = decodedToken.email || "";

  const userDoc = await admin.firestore().collection("users").doc(uid).get();
  if (!userDoc.exists) {
    throw new Error("User not found in database");
  }

  const tenantId = userDoc.data()?.tenantId;
  if (!tenantId) {
    throw new Error("User has no tenant assigned");
  }

  return { uid, email, tenantId };
}
