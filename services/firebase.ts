

// @ts-ignore
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// --- CONFIGURACIÓN DE FIREBASE (KimiPet) ---
const firebaseConfig = {
  apiKey: "AIzaSyA4WOArXua6jqd3mRNI-VWDDozlNFDI8jc",
  authDomain: "kimipet-management.firebaseapp.com",
  projectId: "kimipet-management",
  storageBucket: "kimipet-management.firebasestorage.app",
  messagingSenderId: "694514051058",
  appId: "1:694514051058:web:4e3402fa07a4b555862d6b",
  measurementId: "G-S3F5N31JH3"
};

let db: any = null;

try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  
  // Optional: Initialize Analytics
  try {
    if (typeof window !== 'undefined') {
       getAnalytics(app);
    }
  } catch(err) {
    console.log("Analytics skipped in this environment");
  }
  
  console.log("✅ Firebase conectado: kimipet-management");
} catch (e) {
  console.error("Error inicializando Firebase:", e);
  console.warn("⚠️ La aplicación funcionará en modo LocalStorage debido a un error de conexión.");
}

// --- GENERIC CRUD FUNCTIONS (Cloud with Local Fallback) ---

/**
 * Subscribes to a collection. Uses Firestore if connected, else LocalStorage.
 */
export const subscribeToCollection = (collectionName: string, onUpdate: (data: any[]) => void) => {
  if (db) {
    // --- FIRESTORE MODE (Modular) ---
    const colRef = collection(db, collectionName);
    return onSnapshot(colRef, (snapshot) => {
      const items = snapshot.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id
      }));
      onUpdate(items);
    }, (error) => {
      console.error(`Error de suscripción Firestore (${collectionName}):`, error);
      if (error.code === 'permission-denied') {
          console.warn("Permisos insuficientes. Verifica las Reglas de Seguridad en Firebase Console.");
      }
    });
  } else {
    // --- LOCALSTORAGE MODE (Fallback) ---
    const loadFromLocal = () => {
      try {
        const stored = localStorage.getItem(`kimipet_${collectionName}`);
        onUpdate(stored ? JSON.parse(stored) : []);
      } catch (e) {
        console.error("Local load error", e);
        onUpdate([]);
      }
    };

    // Initial load
    loadFromLocal();

    // Listen for cross-tab updates
    const storageHandler = (e: StorageEvent) => {
      if (e.key === `kimipet_${collectionName}`) {
        loadFromLocal();
      }
    };
    window.addEventListener('storage', storageHandler);

    // Listen for same-tab updates (Custom Event)
    const localHandler = () => loadFromLocal();
    window.addEventListener(`local_update_${collectionName}`, localHandler);

    return () => {
      window.removeEventListener('storage', storageHandler);
      window.removeEventListener(`local_update_${collectionName}`, localHandler);
    };
  }
};

/**
 * Saves a document. Uses Firestore if connected, else LocalStorage.
 */
export const saveDocument = async (collectionName: string, data: any) => {
  if (!data.id) {
    console.error("Error: Data must have an ID");
    return;
  }

  if (db) {
    // --- FIRESTORE MODE (Modular) ---
    try {
      const docRef = doc(db, collectionName, data.id);
      await setDoc(docRef, data, { merge: true });
    } catch (e) {
      console.error("Error guardando en Firestore: ", e);
      alert("Error al guardar en la nube. Verifica tu conexión o permisos.");
    }
  } else {
    // --- LOCALSTORAGE MODE (Fallback) ---
    try {
      const key = `kimipet_${collectionName}`;
      const currentData = JSON.parse(localStorage.getItem(key) || '[]');
      const index = currentData.findIndex((item: any) => item.id === data.id);
      
      if (index >= 0) {
        // Update existing (Merge)
        currentData[index] = { ...currentData[index], ...data };
      } else {
        // Add new
        currentData.push(data);
      }
      
      localStorage.setItem(key, JSON.stringify(currentData));
      // Notify listeners in same tab
      window.dispatchEvent(new Event(`local_update_${collectionName}`));
    } catch (e) {
      console.error("Error saving locally", e);
    }
  }
};

/**
 * Deletes a document. Uses Firestore if connected, else LocalStorage.
 */
export const deleteDocument = async (collectionName: string, id: string) => {
  if (db) {
    // --- FIRESTORE MODE (Modular) ---
    try {
      const docRef = doc(db, collectionName, id);
      await deleteDoc(docRef);
    } catch (e) {
      console.error("Error borrando de Firestore: ", e);
    }
  } else {
    // --- LOCALSTORAGE MODE (Fallback) ---
    try {
      const key = `kimipet_${collectionName}`;
      const currentData = JSON.parse(localStorage.getItem(key) || '[]');
      const newData = currentData.filter((item: any) => item.id !== id);
      
      localStorage.setItem(key, JSON.stringify(newData));
      window.dispatchEvent(new Event(`local_update_${collectionName}`));
    } catch (e) {
      console.error("Error deleting locally", e);
    }
  }
};
