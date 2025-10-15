// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
const firebaseConfig = {
  apiKey: "AIzaSyCLGWInaDjLxhtSbaJfsPD5KXtQO8W0TKk",
  authDomain: "mern-blog-c9786.firebaseapp.com",
  projectId: "mern-blog-c9786",
  storageBucket: "mern-blog-c9786.firebasestorage.app",
  messagingSenderId: "1094194769052",
  appId: "1:1094194769052:web:b676f2f6d1a345c13ed159",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const provider = new GoogleAuthProvider();
const auth = getAuth();

export const authWithGoogle = async () => {
  let user = null;
  await signInWithPopup(auth, provider)
    .then((result) => {
      user = result.user;
    })
    .catch((err) => {
      console.log(err);
    });
  return user;
};
