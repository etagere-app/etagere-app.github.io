// Page publique de la liste de cadeaux (08/12/2026), sans compte, sans cookie. Deux façons d'arriver ici :
// - /c/<jeton> (version d'Olivier) : la liste vient du serveur ; « Je l'offre » réserve un tome (prénom facultatif) ;
//   un identifiant tiré au hasard, gardé dans le stockage local, permet d'annuler depuis le même appareil ;
// - /cadeaux.html#l=<liste> (version libre) : la liste est dans le lien, jamais envoyée au serveur ; un instantané, sans réservation.
// Tout texte reçu (serveur ou lien) est posé par textContent ; une couverture du lien n'est affichée que si c'est une adresse https.
import { T } from './textes.js';
import { el, message } from './commun.js';
import { lireLien } from './sauvegarde.js';
import { ligneTome } from './vues/cadeaux.js';

const main = document.getElementById('contenu');
const jeton = location.pathname.match(/^\/c\/([^/]+)$/)?.[1] || '';
const CLE = 'etagere-cadeaux';
const moi = {
  lire() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } },
  ecrire(o) { try { localStorage.setItem(CLE, JSON.stringify({ ...moi.lire(), ...o })); } catch { /* stockage bloqué : réserver marche, annuler non */ } },
};
const pied = () => el('p.pied', {}, el('a', { href: '/confidentialite.html', texte: 'Confidentialité' }));
const tete = (invite, titre, aide) => [el('p.invite', { texte: invite }), el('h1', { texte: titre }), aide ? el('p.meta', { texte: aide }) : ''];
const fini = ([titre, aide], invite = T.inviteCadeauxLibre) => {
  document.title = `${titre} — Étagère`;
  main.replaceChildren(...tete(invite, titre, aide), pied());
};
async function appel(corps) {
  let r;
  try {
    r = await fetch(`/api/c/${encodeURIComponent(jeton)}`, corps ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) } : {});
  } catch { throw Object.assign(new Error(T.erreurReseau), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erreur || T.erreurReseau), { status: r.status });
  return j;
}

// ---- Version d'Olivier : réservations ----
let etat = null;
function dessiner() {
  const perso = moi.lire(), miens = new Set(perso.miens || []);
  document.title = `${T.inviteCadeaux} — Étagère`;
  if (!etat.tomes.length) return fini(T.listeVide, T.inviteCadeaux);
  const prenom = el('input', { type: 'text', id: 'prenom', name: 'prenom', maxlength: 20, autocomplete: 'given-name', value: perso.prenom || '' });
  const ligne = (x) => {
    const mien = x.reserve && miens.has(x.cle), nom = `${x.titre}, ${x.tome}`;
    let action;
    if (mien) action = el('p.resa.mienne', {}, el('span', { texte: T.tuLOffres }), el('button.bouton.discret', { type: 'button', texte: T.annulerResa, onclick: (e) => envoyer(e, 'annuler', x) }));
    else if (x.reserve) action = el('p.resa', { texte: x.par ? T.reservePar(x.par) : T.dejaReserve });
    else action = el('button.bouton.or', { type: 'button', 'aria-label': T.offrirDit(nom), texte: T.jeLOffre, onclick: (e) => envoyer(e, 'offrir', x, prenom.value) });
    const src = x.image ? `/api/c/${encodeURIComponent(jeton)}/image/${encodeURIComponent(x.cle)}` : null;
    return el(`li.cadeau${mien ? '.mien' : x.reserve ? '.pris' : ''}`, {}, ligneTome(x, [src], action));
  };
  main.replaceChildren(...tete(T.inviteCadeaux, T.titreCadeaux, T.aideCadeaux),
    el('label.champ', { for: 'prenom' }, el('span', { texte: T.tonPrenomFacultatif }), prenom),
    el('ul.cadeaux-liste', { 'aria-live': 'polite' }, ...etat.tomes.map(ligne)), pied());
}

async function envoyer(e, action, x, prenom) {
  const b = e.currentTarget;
  b.disabled = true;
  const perso = moi.lire();
  const appareil = perso.appareil || crypto.randomUUID();
  try {
    etat = await appel({ action, cle: x.cle, appareil, prenom });
  } catch (err) {
    b.disabled = false;
    message(err.message);
    if (err.status === 404 || err.status === 409) await charger(); // liste changée entre-temps : on la relit
    return;
  }
  const miens = new Set(perso.miens || []);
  if (action === 'offrir') miens.add(x.cle); else miens.delete(x.cle);
  moi.ecrire({ appareil, ...(action === 'offrir' ? { prenom: String(prenom || '').trim() } : {}), miens: [...miens].filter((c) => etat.tomes.some((t) => t.cle === c)) });
  message(action === 'offrir' ? T.offreNote(`${x.titre} (${x.tome})`) : T.resaAnnulee(`${x.titre} (${x.tome})`));
  dessiner();
}

async function charger() {
  try { etat = await appel(); } catch (x) {
    if (x.status === 404) return fini(T.listeInconnue, T.inviteCadeaux);
    return main.replaceChildren(el('div.vide', { role: 'alert' }, el('strong', { texte: x.message }),
      el('p', {}, el('button.bouton.or', { type: 'button', texte: T.reessayer, onclick: charger }))), pied());
  }
  dessiner();
}

// ---- Version libre : la liste est dans le lien ----
async function instantane(code) {
  let l;
  try { l = await lireLien(code); } catch { return fini(typeof DecompressionStream === 'undefined' ? [T.lienAbime[0], T.navigateurAncien] : T.lienAbime); }
  const txt = (v, max) => String(v ?? '').slice(0, max);
  const tomes = (Array.isArray(l?.t) ? l.t : []).slice(0, 300).filter(Array.isArray)
    .map(([titre, tome, editeur, couv]) => ({ titre: txt(titre, 160), tome: txt(tome, 80), editeur: txt(editeur, 80), couv: /^https:\/\/[^\s"<>]{1,500}$/.test(couv || '') ? couv : null }))
    .filter((x) => x.titre);
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(l?.d) ? new Date(`${l.d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  if (!tomes.length) return fini(T.listeVide);
  document.title = `${T.inviteCadeauxLibre} — Étagère`;
  main.replaceChildren(...tete(T.inviteCadeauxLibre, T.titreCadeaux, T.instantaneAccord),
    jour ? el('p.carte.instantane', { role: 'note', texte: T.instantaneDu(jour) }) : '',
    el('ul.cadeaux-liste', {}, tomes.map((x) => el('li.cadeau.seul', {}, ligneTome(x, [x.couv])))),
    pied());
}

const code = location.hash.match(/^#l=([A-Za-z0-9_-]+)$/)?.[1];
if (jeton) charger();
else if (code) instantane(code);
else fini(T.lienAbime);
