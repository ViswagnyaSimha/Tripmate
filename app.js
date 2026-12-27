import { initializeApp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, deleteDoc, collection, getDocs, query, orderBy,
  serverTimestamp } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const inr = n => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);
let toastTimer;
const say = text => { $("#msg").textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("#msg").textContent = "", 6000); };

if (firebaseConfig.apiKey.startsWith("PASTE")) $("#msg").textContent = "Add your Firebase values to public/firebase-config.js (see README).";
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb), db = getFirestore(fb);
let user = null, map, markers;

// [name, themes, description, lat, lng]
const PLACES = [
  ["Jaipur", "heritage forts", "Pink City palaces, forts and bazaars.", 26.9124, 75.7873],
  ["Goa", "beach food", "Beaches, old churches and seafood.", 15.4909, 73.8278],
  ["Munnar", "hills nature", "Tea gardens and misty viewpoints.", 10.0889, 77.0595],
  ["Varanasi", "spiritual heritage", "Ghats, boat rides and evening aarti.", 25.3176, 82.9739],
  ["Leh", "mountains adventure", "High passes, monasteries and lakes.", 34.1526, 77.5771],
  ["Rishikesh", "adventure spiritual", "Rafting and yoga beside the Ganga.", 30.0869, 78.2676],
  ["Hampi", "heritage history", "Temple ruins among giant boulders.", 15.335, 76.46],
  ["Port Blair", "beach islands", "Gateway to the Andaman islands.", 11.6234, 92.7265]
];
function renderPlaces(term = "") {
  $("#places").innerHTML = PLACES.filter(p => p.join(" ").toLowerCase().includes(term.toLowerCase())).map(p => `
    <article class="card"><h3>${p[0]}</h3><p>${p[2]}</p>
    <button data-plan="${p[0]}">Plan this trip</button>
    <button class="alt" data-place="${p[0]}">View on map</button></article>`).join("") || "<p>No match. Type any destination on the Plan page.</p>";
}
renderPlaces();
$("#search").oninput = e => renderPlaces(e.target.value);
$("#places").onclick = e => {
  const { plan, place } = e.target.dataset;
  if (plan) { $("#planForm").destination.value = plan; location.hash = "plan"; }
  if (place) { const p = PLACES.find(x => x[0] === place); showOnMap([{ name: p[0], lat: p[3], lng: p[4] }]); }
};

// Navigation
const PRIVATE = ["plan", "trips", "profile"];
function route() {
  let page = location.hash.slice(1) || "explore";
  if (!document.getElementById(page)) page = "explore";
  if (PRIVATE.includes(page) && !user) { say("Log in to use this page."); page = "login"; }
  document.querySelectorAll("main section").forEach(s => s.hidden = s.id !== page);
  document.querySelectorAll("nav a").forEach(a => a.classList.toggle("on", a.hash === "#" + page));
  if (page === "map") initMap();
  if (page === "trips") loadTrips();
}
addEventListener("hashchange", route);

// Map
function initMap() {
  if (!map) {
    map = L.map("mapBox").setView([22.5, 79], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
    markers = L.featureGroup().addTo(map);
  }
  setTimeout(() => map.invalidateSize(), 0);
}
function showOnMap(points) {
  location.hash = "map";
  setTimeout(() => {
    initMap(); map.invalidateSize(); markers.clearLayers();
    points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng))
      .forEach(p => L.marker([p.lat, p.lng]).bindPopup(esc(p.name)).addTo(markers));
    if (markers.getLayers().length) map.fitBounds(markers.getBounds(), { maxZoom: 12, padding: [30, 30] });
  }, 100);
}
$("#mapForm").onsubmit = async e => {
  e.preventDefault();
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(e.target.q.value)}`);
    const [hit] = await r.json();
    if (!hit) return say("Place not found. Try adding the state name.");
    showOnMap([{ name: hit.display_name, lat: Number(hit.lat), lng: Number(hit.lon) }]);
  } catch { say("Map search failed. Try again."); }
};

// Authentication
$("#authForm").onsubmit = async e => {
  e.preventDefault();
  const f = e.target, register = e.submitter?.value === "register", name = f.elements.name.value.trim();
  if (register && !name) return say("Enter your name to create an account.");
  try {
    if (register) {
      const { user: u } = await createUserWithEmailAndPassword(auth, f.email.value, f.password.value);
      await updateProfile(u, { displayName: name });
      await setDoc(doc(db, "users", u.uid), { name, homeCity: "", updatedAt: serverTimestamp() });
      $("#profileForm").elements.name.value = name;
    } else await signInWithEmailAndPassword(auth, f.email.value, f.password.value);
    f.reset(); location.hash = "explore"; say("You are logged in.");
  } catch (err) { say("Sign-in failed: " + (err.code || err.message)); }
};
$("#reset").onclick = async () => {
  const email = $("#authForm").email.value;
  if (!email) return say("Enter your email first.");
  try { await sendPasswordResetEmail(auth, email); say("If that account exists, a reset email is on its way."); }
  catch (err) { say(err.code); }
};
$("#logout").onclick = () => signOut(auth).then(() => location.hash = "explore");

onAuthStateChanged(auth, async u => {
  user = u;
  $("#loginLink").hidden = !!u;
  $("#profileForm").reset(); $("#planForm").reset(); $("#result").innerHTML = $("#tripList").innerHTML = "";
  if (u) {
    $("#email").textContent = u.email;
    try {
      const data = (await getDoc(doc(db, "users", u.uid))).data() || {};
      $("#profileForm").elements.name.value = data.name || u.displayName || "";
      $("#profileForm").homeCity.value = data.homeCity || "";
      $("#planForm").from.value = data.homeCity || "";
      if (data.budget) for (const [k, v] of Object.entries(data.budget)) $("#budgetForm").elements[k].value = v;
      calculate();
    } catch (err) { say("Could not load profile: " + err.code); }
  }
  route();
});
const profileData = () => ({ name: $("#profileForm").elements.name.value.trim() || user.displayName || "Traveller",
  homeCity: $("#profileForm").homeCity.value.trim(), updatedAt: serverTimestamp() });
$("#profileForm").onsubmit = async e => {
  e.preventDefault();
  try { await setDoc(doc(db, "users", user.uid), profileData(), { merge: true }); say("Profile saved."); }
  catch (err) { say("Not saved: " + err.code); }
};

// Budget
const BUDGET_KEYS = ["days", "travellers", "fare", "room", "rooms", "food", "extra"];
function calculate() {
  const v = Object.fromEntries(BUDGET_KEYS.map(k => [k, Math.max(0, Number($("#budgetForm").elements[k].value) || 0)]));
  const total = v.fare * v.travellers + v.room * v.rooms * Math.max(v.days - 1, 0) + v.food * v.travellers * v.days + v.extra;
  $("#total").textContent = `Total ${inr(total)}, or ${inr(total / (v.travellers || 1))} per person (${Math.max(v.days - 1, 0)} nights)`;
  return v;
}
calculate();
$("#budgetForm").oninput = calculate;
$("#budgetForm").onsubmit = async e => {
  e.preventDefault();
  if (!user) { location.hash = "login"; return say("Log in to save your budget."); }
  try { await setDoc(doc(db, "users", user.uid), { ...profileData(), budget: calculate() }, { merge: true }); say("Budget saved."); }
  catch (err) { say("Not saved: " + err.code); }
};

// Plans and trips
function planHTML(t) {
  const costs = Object.entries(t.plan.costs);
  return `<h3>${esc(t.destination)}, ${t.days} days, ${t.travellers} travellers</h3><p>${esc(t.plan.summary)}</p>
  ${t.plan.days.map((d, i) => `<h3>Day ${i + 1}: ${esc(d.title)}</h3><ul>${d.activities.map(a =>
    `<li><b>${esc(a.time)} ${esc(a.name)}</b><br>${esc(a.details)}</li>`).join("")}</ul>`).join("")}
  <h3>Estimated cost</h3><table>${costs.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${inr(v)}</td></tr>`).join("")}
  <tr><td><b>Total (your budget ${inr(t.budget)})</b></td><td><b>${inr(costs.reduce((s, [, v]) => s + (Number(v) || 0), 0))}</b></td></tr></table>
  <ul>${(t.plan.tips || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>
  <p>AI estimates can be wrong. Check prices, timings and locations before booking.</p>`;
}
const points = t => t.plan.days.flatMap(d => d.activities);
function tripCard(t, actions) {
  const el = document.createElement("article");
  el.className = "card";
  el.innerHTML = planHTML(t);
  for (const [label, fn] of actions) {
    const b = document.createElement("button");
    b.textContent = label; b.className = "alt"; b.onclick = () => fn(b, el);
    el.append(b);
  }
  return el;
}
$("#planForm").onsubmit = async e => {
  e.preventDefault();
  const btn = e.target.querySelector("button"), input = Object.fromEntries(new FormData(e.target)), owner = user.uid;
  btn.disabled = true; btn.textContent = "Creating plan…";
  try {
    const res = await fetch("/api/plan", { method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + await user.getIdToken() },
      body: JSON.stringify(input) });
    const plan = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(plan.error || "Server error");
    if (user?.uid !== owner) return;
    const trip = { destination: input.destination.trim(), days: +input.days, travellers: +input.travellers, budget: +input.budget, plan };
    $("#result").replaceChildren(tripCard(trip, [
      ["Save to My Trips", async b => {
        b.disabled = true;
        try { await addDoc(collection(db, "users", owner, "trips"), { ...trip, createdAt: serverTimestamp() }); say("Trip saved."); }
        catch (err) { b.disabled = false; say("Not saved: " + err.code); }
      }],
      ["Show on map", () => showOnMap(points(trip))]
    ]));
  } catch (err) { say(err.message); }
  finally { btn.disabled = false; btn.textContent = "Create plan"; }
};
async function loadTrips() {
  const list = $("#tripList"), owner = user.uid;
  list.textContent = "Loading trips…";
  try {
    const snap = await getDocs(query(collection(db, "users", owner, "trips"), orderBy("createdAt", "desc")));
    if (user?.uid !== owner) return;
    if (snap.empty) return void (list.innerHTML = `<p>No saved trips yet. <a href="#plan">Plan your first trip</a>.</p>`);
    list.replaceChildren(...snap.docs.map(d => tripCard(d.data(), [
      ["Show on map", () => showOnMap(points(d.data()))],
      ["Delete trip", async (b, el) => {
        if (!confirm("Delete this trip?")) return;
        try { await deleteDoc(d.ref); el.remove(); say("Trip deleted."); } catch (err) { say(err.code); }
      }]
    ])));
  } catch (err) { list.textContent = "Could not load trips: " + err.code; }
}
