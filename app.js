import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

$("sign-in").addEventListener("click", async () => {
  $("sign-in-error").textContent = "";
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    // 휴대폰 사파리에서 팝업이 막히면 페이지 이동 방식으로 다시 시도
    if (e?.code === "auth/popup-blocked" || e?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
    } else if (e?.code !== "auth/popup-closed-by-user") {
      $("sign-in-error").textContent = `로그인하지 못했어요 (${e?.code ?? "알 수 없음"}).`;
    }
  }
});
$("sign-out").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  $("loading").hidden = true;
  $("signed-out").hidden = !!user;
  $("signed-in").hidden = !user;
  if (!user) return;
  $("who").textContent = `${user.displayName ?? ""} (${user.email ?? ""})`;
  // 저장과 읽기가 실제로 되는지 확인: users/{uid}/meta/ping 문서를 쓰고 다시 읽는다.
  try {
    const ref = doc(db, "users", user.uid, "meta", "ping");
    await setDoc(ref, { at: serverTimestamp(), from: navigator.userAgent.slice(0, 80) }, { merge: true });
    const snap = await getDoc(ref);
    $("sync-status").textContent = snap.exists() ? "저장과 읽기가 정상이에요. 휴대폰과 PC가 같은 기록을 봐요." : "읽기에 실패했어요.";
  } catch (e) {
    $("sync-status").textContent = e?.code === "permission-denied"
      ? "보안 규칙이 아직 적용되지 않았어요. README의 '보안 규칙 붙여넣기'를 해 주세요."
      : `서버 연결 실패 (${e?.code ?? e}).`;
  }
});
