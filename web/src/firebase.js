// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFireStore} from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBBd4Ajme3YpxYbDaHPIOv-MRaZ3GJjYMk",
  authDomain: "receipt-displayer.firebaseapp.com",
  databaseURL: "https://receipt-displayer-default-rtdb.firebaseio.com",
  projectId: "receipt-displayer",
  storageBucket: "receipt-displayer.firebasestorage.app",
  messagingSenderId: "885865944761",
  appId: "1:885865944761:web:afc54e4f8ac68c5984ed68",
  measurementId: "G-6TMDPQZSVS"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const db = getFireStore(app)