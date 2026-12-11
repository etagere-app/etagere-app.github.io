// Deux propriétaires (11/12/2026) : séparer vite la collection en cas de déménagement. Version d'Olivier seulement.
// Les prénoms viennent de /api/session (source : PROPRIETAIRES dans serveur/serveur.js) ; la version libre n'en reçoit
// aucun, donc ni case, ni filtre, ni repère. Série à 0 = 1er prénom, 1 = 2e.
let noms = null;
export const definirProprietaires = (n) => { noms = Array.isArray(n) && n.length === 2 ? n : null; };
export const deuxProprietaires = () => noms;
export const duSecond = (s) => !!noms && s.proprietaire === 1;
