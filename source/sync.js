// Google sign-in and syncing. The app keeps its own copy on the device and works without this.
import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, onSnapshot, getDocFromServer } from 'firebase/firestore';
// Named, so it never shares stored data with another app on the same web address.
const app = initializeApp(window.FIREBASE_CONFIG, 'sideline'), auth = getAuth(app), fs = getFirestore(app);
let uid;
const ref = () => doc(fs, 'users', uid, 'items', 'sideline');
window.sync = {
  start: f => onAuthStateChanged(auth, u => { uid = u?.uid; f(u ? { id: u.uid, email: u.email } : null); }),
  signIn: () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, p); },
  signOut: () => signOut(auth),
  // Saved as one piece of text, because Firestore can't hold a list inside a list.
  set: v => setDoc(ref(), { type: 'sideline', ts: v.ts, data: JSON.stringify(v) }),
  // Deleting leaves only a time, so the user's other devices know to delete their copies too.
  // It asks the server first: offline, that fails, so a deletion is never left waiting in the background.
  gone: async t => { await getDocFromServer(ref()); await setDoc(ref(), { type: 'sideline', ts: t, data: JSON.stringify({ gone: t }) }); },
  // A cached "nothing here" is not proof that nothing is saved, so only the server's word counts.
  watch: (next, err) => onSnapshot(ref(), s => { if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; let v = null; if (s.exists()) { try { v = JSON.parse(s.data().data); } catch { return err({ code: 'bad-data' }); } } next(v); }, err),
};
dispatchEvent(new Event('sync-ready'));
