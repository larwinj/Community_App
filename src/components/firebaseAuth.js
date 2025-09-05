import { initializeApp } from "firebase/app";
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyCxRJJRjFlLch-tvLW5WYCSMsDg0LRURY0",
  authDomain: "community-app-c97b6.firebaseapp.com",
  projectId: "community-app-c97b6",
  storageBucket: "community-app-c97b6.firebasestorage.app",
  messagingSenderId: "754396259957",
  appId: "1:754396259957:web:8f0bd86aab9059a8177a3c",
  measurementId: "G-4NQTF6424G"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getFirestore(app);

export { auth, database };