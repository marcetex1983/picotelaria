
// src/lib/firebase.ts
import { initializeApp, getApps, getApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
// To enable Analytics, add: import { getAnalytics } from "firebase/analytics";
// import { getAuth } from 'firebase/auth'; // Add if auth is needed later
// import { getStorage } from 'firebase/storage'; // Add if storage is needed later

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID, // Optional: Firebase Analytics
};

let app: FirebaseApp | undefined;
let db: Firestore | null = null;

const essentialConfigPresent =
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId;

if (!essentialConfigPresent) {
  console.error(
    'CRITICAL FIREBASE CONFIG ERROR: Firebase configuration is missing or incomplete. ' +
    'Please check your .env.local file and ensure all required NEXT_PUBLIC_FIREBASE_PROJECT_ID, ' +
    'NEXT_PUBLIC_FIREBASE_API_KEY, and NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN variables are set correctly. ' +
    'Firebase services will NOT be available until this is resolved.'
  );
  // db continua nulo, app continua indefinido
} else {
  if (!getApps().length) {
    try {
      app = initializeApp(firebaseConfig);
    } catch (e: any) {
      console.error("Firebase initialization failed:", e.message, "Check your Firebase config details in .env.local. Error details:", e);
      app = undefined; // Garante que app é undefined se a inicialização falhar
    }
  } else {
    app = getApp();
  }

  if (app) {
    try {
      db = getFirestore(app);
      // console.log("Firebase and Firestore initialized successfully."); // Log de sucesso pode ser útil, mas removido para diminuir o ruído.
    } catch (e: any) {
      console.error("Firestore initialization failed:", e.message, "Error details:", e);
      db = null;
    }
  } else if (essentialConfigPresent) {
    // Este caso significa que essentialConfigPresent era true, mas 'app' ainda é indefinido.
    // Isso geralmente implica que initializeApp() falhou, e o erro deveria ter sido capturado acima.
    // A mensagem de erro de inicialização já foi logada, então não precisamos de outra aqui.
    db = null; // Garante que db é null se app não foi inicializado
  }
}

export { app, db };
