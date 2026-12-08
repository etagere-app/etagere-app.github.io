// « Ma liste de cadeaux » (08/12/2026) : les tomes voulus, et le lien à envoyer à la famille.
// Version d'Olivier : lien /c/<jeton> révocable, nombre de réservations seulement (jamais lesquelles).
// Libre : la liste (série, n°, éditeur, adresse de la couverture) compressée dans le lien, après « # » : un instantané.
// ligneTome() sert aussi à la page publique (public/cadeaux.js).
import { T } from '../textes.js';
import { api, el, teinte, message } from '../commun.js';
import { versLien } from '../sauvegarde.js';

// Un tome : petite couverture (image, sinon dessinée à la teinte de la série), série, n° et éditeur, puis l'action.
// sources : adresses essayées dans l'ordre (couverture du tome, puis de la série).
export function ligneTome(x, sources, ...action) {
  const mini = teinte(el('span.mini', { 'aria-hidden': 'true' }), x.titre);
  const restes = sources.filter(Boolean);
  if (restes.length) {
    const img = el('img', { src: restes.shift(), alt: '', loading: 'lazy', decoding: 'async', width: 56, height: 84 });
    img.addEventListener('error', () => { if (restes.length) img.src = restes.shift(); else mini.replaceChildren(el('b', { texte: x.titre })); });
    mini.append(img);
  } else mini.append(el('b', { texte: x.titre }));
  return el('div.cadeau-corps', {}, mini, el('div', {}, el('h3', { texte: x.titre }), el('p.meta', { texte: [x.tome, x.editeur].filter(Boolean).join(' · ') }), ...action));
}

function boutonsPartage(url) {
  const copier = el('button.bouton.discret', { type: 'button', texte: T.copier, onclick: async () => {
    try { await navigator.clipboard.writeText(url); message(T.lienCadeauxCopie); } catch { message(T.copieImpossible); }
  } });
  if (!navigator.share) return [copier];
  return [el('button.bouton.or', { type: 'button', texte: T.partagerListe, onclick: () => navigator.share({ title: T.cadeaux, text: T.partageCadeauxTexte, url }).catch(() => {}) }), copier];
}

export async function vueCadeaux({ libre = false, recharger }) {
  const c = await api('cadeaux');
  const zone = el('section.page-cadeaux', { 'aria-labelledby': 't-cadeaux' }, el('h2', { id: 't-cadeaux', texte: T.cadeaux }));
  if (!c.tomes.length) return zone.append(el('div.vide', {}, el('strong', { texte: T.cadeauxVide[0] }), T.cadeauxVide[1])), zone;
  const aujourdhui = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  let partage;
  if (libre) {
    // le lien est prêt AVANT l'appui (Safari refuse le partage après une attente)
    const url = typeof CompressionStream === 'undefined' ? null
      : `${location.origin}/cadeaux.html#l=${await versLien({ d: aujourdhui, t: c.tomes.map((x) => [x.titre, x.tome, x.editeur || '', x.couverture || '']) })}`;
    partage = url ? el('div.carte.partage', {}, el('p.lien-partage', { texte: `${url.replace(/^https?:\/\//, '').slice(0, 64)}…` }),
      el('p.aide', { texte: T.instantaneAide }), el('div.bts', {}, ...boutonsPartage(url))) : el('p.aide', { texte: T.navigateurAncien });
  } else if (!c.jeton) {
    partage = el('button.bouton.or.large', { type: 'button', texte: T.creerLienCadeaux, onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { await api('cadeaux', { method: 'POST' }); recharger(); } catch (x) { e.target.disabled = false; message(x.message); }
    } });
  } else {
    const url = `${location.origin}/c/${c.jeton}`;
    let sur = false;
    const arret = el('button.bouton.danger', { type: 'button', texte: T.arreterPartage, onclick: async () => {
      if (!sur) { sur = true; arret.textContent = T.confirmerArret; setTimeout(() => { sur = false; arret.textContent = T.arreterPartage; }, 5000); return; }
      try { await api('cadeaux', { method: 'DELETE' }); message(T.partageArrete); recharger(); } catch (x) { message(x.message); }
    } });
    partage = el('div.carte.partage', { role: 'status' }, el('h3', { texte: T.lienCadeauxPret }), el('p.lien-partage', { texte: url.replace(/^https?:\/\//, '') }),
      el('p.aide', { texte: T.reservesCompte(c.reserves) }), el('div.bts', {}, ...boutonsPartage(url)), el('div.bts', {}, arret));
  }
  const liste = el('ul.cadeaux-liste', {}, ...c.tomes.map((x) => el('li.cadeau', {},
    ligneTome(x, x.image ? [`/api/couverture/${x.serie_id}/${x.numero}`, `/api/couverture/${x.serie_id}`] : []))));
  zone.append(el('p.meta', { texte: T.cadeauxCompte(c.tomes.length) }), el('p.aide', { texte: libre ? T.cadeauxAideLibre : T.cadeauxAide }), partage,
    el('h3.petit', { texte: T.ceQueVoitFamille }), el('p.aide', { texte: T.cadeauxQuoi }), liste, el('p.aide', { texte: T.quitteListe }));
  return zone;
}
