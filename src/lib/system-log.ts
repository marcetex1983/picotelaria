
'use server';

import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface LogDetails {
  [key: string]: any;
}

/**
 * Adds a log entry to the system_logs collection in Firestore.
 * @param username The username of the user performing the action.
 * @param action A descriptive string of the action performed.
 * @param details Optional additional details about the action.
 */
export async function addSystemLog(
  username: string | null,
  action: string,
  details?: LogDetails
): Promise<void> {
  if (!db) {
    console.error('System Log Error: Firestore not available. Log not recorded.');
    return;
  }
  if (!username) {
    console.warn('System Log Warning: Username not provided. Log recorded as "Sistema".');
  }

  try {
    const logData = {
      timestamp: new Date().toISOString(), // Client-side timestamp for immediate availability
      serverTimestamp: serverTimestamp(), // Firestore server-side timestamp for accuracy
      username: username || 'Sistema',
      action,
      ...(details && { details }), // Spread details only if they exist
    };
    await addDoc(collection(db, 'system_logs'), logData);
  } catch (error) {
    console.error('System Log Error: Failed to record log to Firestore.', error);
    // Do not throw error to prevent breaking the main application flow
  }
}
