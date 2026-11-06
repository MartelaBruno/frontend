// Fonctions utilitaires partagées par les pages du frontend

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

function getUtilisateur() {
  const data = localStorage.getItem('utilisateur');
  return data ? JSON.parse(data) : null;
}

// --- Écran de chargement (évite les clics répétés pendant que les données arrivent) ---
let _requetesEnCours = 0;
let _chargeur = null;
let _chargeurDebut = 0;
let _chargeurActif = false;   // vrai tant que l'écran de la page courante n'a pas été retiré une première fois
let _minuteurChargeur = null;

function montrerChargeur(texte = 'Chargement…') {
  if (_chargeur || !document.body) return;
  _chargeurDebut = Date.now();
  _chargeur = document.createElement('div');
  _chargeur.className = 'chargeur-page';
  _chargeur.setAttribute('role', 'status');
  _chargeur.setAttribute('aria-live', 'polite');
  _chargeur.innerHTML = `<div class="chargeur-contenu">
      <img src="/images/emblem-192.png" alt="" class="chargeur-logo">
      <div class="chargeur-ligne" aria-hidden="true"></div>
      <span class="visually-hidden">${echapper(texte)}</span>
    </div>`;
  document.body.appendChild(_chargeur);
}

function masquerChargeur() {
  clearTimeout(_minuteurChargeur);
  if (!_chargeur) return;
  const el = _chargeur;
  _chargeur = null;
  // Reste visible au moins 350 ms pour éviter un clignotement
  const attente = Math.max(0, 350 - (Date.now() - _chargeurDebut));
  setTimeout(() => { el.classList.add('sortie'); setTimeout(() => el.remove(), 260); }, attente);
}

// Chargement d'une page connectée : visible jusqu'à ce que les premières données soient reçues (5 s maximum)
function demarrerChargeurPage() {
  _chargeurActif = true;
  montrerChargeur('Chargement…');
  clearTimeout(_minuteurChargeur);
  _minuteurChargeur = setTimeout(() => { _chargeurActif = false; masquerChargeur(); }, 5000);
}

function requeteTerminee() {
  _requetesEnCours = Math.max(0, _requetesEnCours - 1);
  if (_requetesEnCours === 0 && _chargeurActif) {
    // Petite marge : une page enchaîne souvent plusieurs requêtes l'une après l'autre
    clearTimeout(_minuteurChargeur);
    _minuteurChargeur = setTimeout(() => {
      if (_requetesEnCours === 0) { _chargeurActif = false; masquerChargeur(); }
    }, 250);
  }
}

async function apiFetch(endpoint, options = {}) {
  _requetesEnCours++;
  try {
    return await apiFetchInterne(endpoint, options);
  } finally {
    requeteTerminee();
  }
}

async function apiFetchInterne(endpoint, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await response.json();
  if (response.status === 403 && /suspendu/i.test(data.message || '') && !location.pathname.endsWith('login.html')) {
    localStorage.removeItem('token'); localStorage.removeItem('utilisateur');
    // On garde le motif (avec la date de fin) pour l'afficher sur la page de connexion
    try { sessionStorage.setItem('messageConnexion', data.message); } catch (e) { /* stockage indisponible */ }
    window.location.href = '/login.html';
  }
  if (!response.ok) throw new Error(data.message || 'Erreur inconnue.');
  return data;
}

// --- Exemple : connexion ---
// const { token, utilisateur } = await apiFetch('/auth/connexion', {
//   method: 'POST',
//   body: JSON.stringify({ email, mot_de_passe })
// });
// localStorage.setItem('token', token);
// localStorage.setItem('utilisateur', JSON.stringify(utilisateur));

// --- Menu latéral partagé par toutes les pages connectées ---
function initialesUtilisateur(u) {
  return (u.nom[0] + (u.prenom ? u.prenom[0] : '')).toUpperCase();
}

// Avatar rond : photo de profil si elle existe, sinon les initiales
function avatarHtml(u, classe = '') {
  const ini = echapper(((u.nom || '?')[0] + (u.prenom ? u.prenom[0] : '')).toUpperCase());
  if (u.photo_profil) return `<span class="avatar-rond ${classe}"><img src="${echapper(u.photo_profil)}" alt="" onerror="this.parentNode.textContent='${ini}'"></span>`;
  return `<span class="avatar-rond ${classe}">${ini}</span>`;
}

const LIENS_SIDEBAR_ETUDIANT = [
  { id: 'dashboard', href: '/dashboard.html', icone: 'bi-grid-1x2-fill', label: 'Tableau de bord' },
  { id: 'catalogue', href: '/catalogue.html', icone: 'bi-search', label: 'Catalogue' },
  { section: 'Espace propriétaire' },
  { id: 'mes-livres', href: '/mes-livres.html', icone: 'bi-journal-bookmark-fill', label: 'Mes livres' },
  { section: 'Espace emprunteur' },
  { id: 'mes-demandes', href: '/mes-demandes.html', icone: 'bi-box-arrow-in-down', label: 'Mes demandes' },
  { section: 'Suivi' },
  { id: 'historique', href: '/historique.html', icone: 'bi-clock-history', label: 'Historique des transactions' },
  { id: 'messagerie', href: '/messagerie.html', icone: 'bi-chat-dots', label: 'Messagerie', badgeId: 'sidebarBadgeMessages' }
];

// Liens du bas du menu et pages sans entrée dans le menu (pour le fil d'Ariane)
const LIEN_PARAMETRES = { id: 'parametres', href: '/parametres.html', icone: 'bi-gear', label: 'Paramètres' };
const LIEN_PROFIL = { id: 'profil', label: 'Mon profil' };

const LIENS_SIDEBAR_ADMIN = [
  { id: 'dashboard', href: '/admin.html', icone: 'bi-speedometer2', label: 'Tableau de bord' },
  { id: 'utilisateurs', href: '/admin.html?vue=utilisateurs', icone: 'bi-people-fill', label: 'Utilisateurs' },
  { id: 'livres', href: '/admin.html?vue=livres', icone: 'bi-journal-bookmark-fill', label: 'Livres' },
  { id: 'historique', href: '/admin.html?vue=historique', icone: 'bi-clock-history', label: 'Historique des transactions' },
  { id: 'matricules', href: '/admin.html?vue=matricules', icone: 'bi-patch-check-fill', label: 'Matricules' },
  { id: 'administrateurs', href: '/admin.html?vue=administrateurs', icone: 'bi-person-gear', label: 'Administrateurs' },
  { id: 'signalements', href: '/admin.html?vue=signalements', icone: 'bi-flag-fill', label: 'Signalements' }
];

function rendreSidebar(pageActive, estAdmin) {
  const utilisateur = getUtilisateur();
  const liens = estAdmin ? LIENS_SIDEBAR_ADMIN : LIENS_SIDEBAR_ETUDIANT;

  const items = liens.map(l => l.section ? `<div class="sidebar-section"><span>${l.section}</span></div>` : `
    <a href="${l.href}" class="sidebar-link ${l.id === pageActive ? 'active' : ''}" data-tip="${l.label}" aria-label="${l.label}">
      <i class="bi ${l.icone}"></i>
      <span>${l.label}</span>
      ${l.badgeId ? `<span class="sidebar-badge d-none" id="${l.badgeId}"></span>` : ''}
    </a>
  `).join('');

  return `
    <div class="sidebar-brand"><span class="marque-logo"><img src="/images/emblem-192.png" alt=""></span><span>IndramBoky${estAdmin ? ' Admin' : ''}</span></div>
    <nav class="sidebar-nav">${items}</nav>
    <div class="sidebar-bas">
      <a href="${LIEN_PARAMETRES.href}" class="sidebar-link ${pageActive === 'parametres' ? 'active' : ''}" data-tip="${LIEN_PARAMETRES.label}" aria-label="${LIEN_PARAMETRES.label}"><i class="bi ${LIEN_PARAMETRES.icone}"></i><span>${LIEN_PARAMETRES.label}</span></a>
      <a href="#" id="btnDeconnexionSidebar" class="sidebar-link sidebar-deconnexion" data-tip="Déconnexion" aria-label="Déconnexion"><i class="bi bi-box-arrow-right"></i><span>Déconnexion</span></a>
    </div>
  `;
}

// --- Mode sombre / clair ---
function appliquerThemeInitial() {
  const theme = localStorage.getItem('theme');
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
}

function basculerTheme() {
  const nouveau = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  if (nouveau === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
  localStorage.setItem('theme', nouveau);

  document.querySelectorAll('#btnBasculerTheme i').forEach(icone => {
    icone.className = nouveau === 'dark' ? 'bi bi-sun' : 'bi bi-moon-stars';
  });
}

appliquerThemeInitial();

// ============================================================
// Toasts (remplacent alert() : non bloquants)
// ============================================================
// Couverture typographique (quand le livre n'a pas de photo) : couleur stable selon le titre
function couvertureTexte(titre, matiere) {
  const couleurs = ['#1D6FE5', '#0E8F7E', '#B86E00', '#6D4BD8', '#C93B40'];
  let h = 0;
  for (const c of String(titre || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<div class="placeholder-img couverture-texte" style="background:${couleurs[h % couleurs.length]}">
    <span class="couv-matiere">${echapper(matiere || 'Livre')}</span>
    <span class="couv-titre">${echapper(titre || '')}</span></div>`;
}

// Miniature de couverture pour les tableaux (photo ou couverture typographique)
function miniCouv(image, titre) {
  if (image) return `<img class="mini-couv" src="${echapper(image)}" alt="">`;
  const couleurs = ['#1D6FE5', '#0E8F7E', '#B86E00', '#6D4BD8', '#C93B40'];
  let h = 0;
  for (const c of String(titre || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="mini-couv mini-couv-texte" style="background:${couleurs[h % couleurs.length]}">${echapper((titre || '?').trim().charAt(0).toUpperCase())}</span>`;
}

function echapper(v) {
  return v === null || v === undefined ? '' : String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(message, type = 'succes') {
  let zone = document.getElementById('zoneToasts');
  if (!zone) {
    zone = document.createElement('div');
    zone.id = 'zoneToasts';
    zone.className = 'zone-toasts';
    zone.setAttribute('aria-live', 'polite');
    document.body.appendChild(zone);
  }
  const icones = { succes: 'bi-check-circle-fill', erreur: 'bi-exclamation-triangle-fill', info: 'bi-bell-fill' };
  const el = document.createElement('div');
  el.className = `toast-ul toast-${type}`;
  el.innerHTML = `<i class="bi ${icones[type] || icones.info}"></i><span>${echapper(message)}</span>`;
  zone.appendChild(el);
  setTimeout(() => { el.classList.add('sortie'); setTimeout(() => el.remove(), 250); }, type === 'erreur' ? 5000 : 3500);
}

// Les anciens alert('...') des pages s'affichent désormais comme des toasts
window.alert = (message) => toast(message, /erreur|impossible|invalide|incorrect|échou|oblig|doit/i.test(String(message)) ? 'erreur' : 'info');

// ============================================================
// Boîte de confirmation (remplace confirm())
// ============================================================

// ===== SweetAlert2 (chargé à la demande depuis le CDN) =====
let _promesseSwal = null;
function chargerSweetAlert() {
  if (window.Swal) return Promise.resolve(window.Swal);
  if (_promesseSwal) return _promesseSwal;
  // 1) copie locale (fonctionne même si le CDN est bloqué), 2) sinon le CDN
  const charger = (src) => new Promise((ok) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => ok(window.Swal || null);
    script.onerror = () => { script.remove(); ok(null); };
    document.head.appendChild(script);
  });
  _promesseSwal = charger('/js/vendor/sweetalert2.all.min.js')
    .then((S) => S || charger('https://cdn.jsdelivr.net/npm/sweetalert2@11.14.5/dist/sweetalert2.all.min.js'));
  return _promesseSwal;
}
// Affiche une alerte ; si SweetAlert2 est indisponible, la page continue sans bloquer.
// Ajoute un petit œil « afficher / masquer » sur des champs mot de passe (ex. dans une fenêtre SweetAlert)
function activerOeil(...ids) {
  ids.forEach((id) => {
    const champ = document.getElementById(id);
    if (!champ || champ.dataset.oeil) return;
    champ.dataset.oeil = '1';
    const enveloppe = document.createElement('div');
    enveloppe.className = 'oeil-wrap';
    champ.parentNode.insertBefore(enveloppe, champ);
    enveloppe.appendChild(champ);
    champ.style.paddingRight = '2.75rem';
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'oeil-btn';
    bouton.setAttribute('aria-label', 'Afficher le mot de passe');
    bouton.innerHTML = '<i class="bi bi-eye"></i>';
    bouton.addEventListener('click', () => {
      const cache = champ.type === 'password';
      champ.type = cache ? 'text' : 'password';
      bouton.firstChild.className = cache ? 'bi bi-eye-slash' : 'bi bi-eye';
      bouton.setAttribute('aria-label', cache ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    });
    enveloppe.appendChild(bouton);
  });
}

async function alerteSweet(options) {
  const Swal = await chargerSweetAlert();
  if (!Swal) return { isConfirmed: true };
  return Swal.fire(Object.assign({
    confirmButtonColor: '#1D6FE5',
    cancelButtonColor: '#6B7A90',
    buttonsStyling: true,
    customClass: { popup: 'swal-unilivres' }
  }, options));
}

function confirmer({ titre = 'Confirmer', message = '', texteOk = 'Confirmer', danger = false } = {}) {
  return new Promise((resolve) => {
    const fond = document.createElement('div');
    fond.className = 'dialogue-fond';
    fond.innerHTML = `
      <div class="dialogue" role="alertdialog" aria-modal="true" aria-labelledby="dialogueTitre">
        <div class="dialogue-icone ${danger ? 'danger' : ''}"><i class="bi ${danger ? 'bi-trash' : 'bi-question-circle'}"></i></div>
        <h2 class="dialogue-titre" id="dialogueTitre">${echapper(titre)}</h2>
        <p class="dialogue-texte">${echapper(message)}</p>
        <div class="dialogue-actions">
          <button type="button" class="btn btn-outline-secondary" data-act="non">Annuler</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="oui">${echapper(texteOk)}</button>
        </div>
      </div>`;
    const clavier = (e) => { if (e.key === 'Escape') fermer(false); };
    const fermer = (valeur) => { document.removeEventListener('keydown', clavier); fond.remove(); resolve(valeur); };
    fond.addEventListener('click', (e) => {
      if (e.target === fond) return fermer(false);
      const b = e.target.closest('[data-act]');
      if (b) fermer(b.dataset.act === 'oui');
    });
    document.addEventListener('keydown', clavier);
    document.body.appendChild(fond);
    fond.querySelector('[data-act="non"]').focus();
  });
}

// ============================================================
// Notifications (cloche + panneau + temps réel)
// ============================================================
let _promesseSocket = null;
function getSocket() {
  if (_promesseSocket) return _promesseSocket;
  _promesseSocket = new Promise((resolve) => {
    const creer = () => resolve(io({ auth: { token: getToken() } }));
    if (typeof io !== 'undefined') return creer();
    const s = document.createElement('script');
    s.src = '/socket.io/socket.io.js';
    s.onload = creer;
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return _promesseSocket;
}

const ICONES_NOTIF = {
  demande_recue: 'bi-inbox', demande_acceptee: 'bi-check2-circle', demande_refusee: 'bi-x-circle', retour_confirme: 'bi-arrow-return-left', rappel: 'bi-alarm', retard: 'bi-exclamation-triangle'
};
let _notifications = [];

function tempsRelatif(d) {
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function rendreNotifications() {
  const point = document.getElementById('pointNotifications');
  if (point) {
    const nbNonLues = _notifications.filter(n => !n.lue).length;
    point.textContent = nbNonLues > 99 ? '99+' : String(nbNonLues);
    point.classList.toggle('d-none', nbNonLues === 0);
  }
  const liste = document.getElementById('listeNotifications');
  if (!liste) return;
  if (_notifications.length === 0) {
    liste.innerHTML = '<p class="notif-vide"><i class="bi bi-bell-slash"></i>Aucune notification pour le moment.</p>';
    return;
  }
  liste.innerHTML = _notifications.map(n => `
    <div class="notif-item ${n.lue ? '' : 'non-lue'}">
      <a href="${echapper(n.lien || '#')}" class="notif-lien" data-id="${n.id_notification}">
        <i class="bi ${ICONES_NOTIF[n.type] || 'bi-bell'}"></i>
        <span class="notif-texte">${echapper(n.message)}<small>${tempsRelatif(n.date_creation)}</small></span>
      </a>
      <button type="button" class="btn-icone petit" data-suppr="${n.id_notification}" title="Supprimer" aria-label="Supprimer la notification"><i class="bi bi-x-lg"></i></button>
    </div>`).join('');
}

async function chargerNotifications() {
  try {
    const { notifications } = await apiFetch('/notifications');
    _notifications = notifications;
    rendreNotifications();
  } catch (e) { /* silencieux : la table peut ne pas exister tant que la migration SQL n'est pas faite */ }
}

async function initNotifications() {
  const panneau = document.createElement('div');
  panneau.className = 'panneau-notif d-none';
  panneau.innerHTML = `
    <div class="panneau-notif-entete">
      <strong>Notifications</strong>
      <span class="d-flex gap-1">
        <button type="button" class="btn-icone petit" id="btnToutLire" title="Tout marquer comme lu" aria-label="Tout marquer comme lu"><i class="bi bi-check2-all"></i></button>
        <button type="button" class="btn-icone petit danger" id="btnToutEffacer" title="Tout effacer" aria-label="Tout effacer"><i class="bi bi-trash"></i></button>
      </span>
    </div>
    <div id="listeNotifications"></div>
    <a href="/parametres.html" class="panneau-notif-pied"><i class="bi bi-gear"></i> Paramètres de notifications</a>`;
  document.body.appendChild(panneau);

  document.getElementById('btnNotifications').addEventListener('click', (e) => {
    e.stopPropagation();
    panneau.classList.toggle('d-none');
    if (!panneau.classList.contains('d-none')) {
      const r = document.getElementById('btnNotifications').getBoundingClientRect();
      panneau.style.top = `${r.bottom + 8}px`;
      if (window.innerWidth > 768) panneau.style.right = `${window.innerWidth - r.right}px`;
      chargerNotifications();
    }
  });
  document.addEventListener('click', (e) => { if (!panneau.contains(e.target)) panneau.classList.add('d-none'); });

  panneau.addEventListener('click', async (e) => {
    const suppr = e.target.closest('[data-suppr]');
    if (suppr) {
      e.preventDefault();
      _notifications = _notifications.filter(n => String(n.id_notification) !== suppr.dataset.suppr);
      rendreNotifications();
      apiFetch(`/notifications/${suppr.dataset.suppr}`, { method: 'DELETE' }).catch(() => {});
      return;
    }
    const lien = e.target.closest('.notif-lien');
    if (lien) apiFetch(`/notifications/${lien.dataset.id}/lire`, { method: 'PATCH' }).catch(() => {});
  });
  document.getElementById('btnToutLire').addEventListener('click', async () => {
    try { await apiFetch('/notifications/lire-tout', { method: 'PATCH' }); _notifications.forEach(n => { n.lue = 1; }); rendreNotifications(); }
    catch (err) { toast(err.message, 'erreur'); }
  });
  document.getElementById('btnToutEffacer').addEventListener('click', async () => {
    if (_notifications.length === 0) return;
    if (!await confirmer({ titre: 'Tout effacer ?', message: 'Toutes vos notifications seront supprimées définitivement.', texteOk: 'Tout effacer', danger: true })) return;
    try { await apiFetch('/notifications', { method: 'DELETE' }); _notifications = []; rendreNotifications(); }
    catch (err) { toast(err.message, 'erreur'); }
  });

  chargerNotifications();
  const socket = await getSocket();
  if (socket) {
    socket.on('notification', (n) => {
      _notifications.unshift(n);
      rendreNotifications();
      toast(n.message, 'info');
      document.dispatchEvent(new CustomEvent('notification-recue', { detail: n }));
    });
  }
}

// ============================================================
// Barre du haut : fil d'Ariane, notifications, thème, compte
// ============================================================
function initBarreHaut(pageActive, estAdmin) {
  const utilisateur = getUtilisateur() || {};
  const liens = [...(estAdmin ? LIENS_SIDEBAR_ADMIN : LIENS_SIDEBAR_ETUDIANT), LIEN_PARAMETRES, LIEN_PROFIL];
  const lienActif = liens.find(l => l.id === pageActive);
  const estSombre = document.documentElement.getAttribute('data-theme') === 'dark';
  const nom = `${utilisateur.nom || ''} ${utilisateur.prenom || ''}`.trim();
  const lienCompte = '/profil.html';

  const barre = document.createElement('header');
  barre.className = 'topbar';
  const roleLibelle = estAdmin ? 'Administrateur' : (utilisateur.sexe === 'F' ? 'Étudiante' : 'Étudiant');
  const recherche = `<div class="topbar-chemin"><i class="bi bi-house-door"></i><span>IndramBoky</span>${lienActif ? `<i class="bi bi-chevron-right"></i><strong>${echapper(lienActif.label)}</strong>` : ''}</div>`;
  const retour = pageActive === 'dashboard' ? '' : `<button type="button" class="bouton-retour" id="btnRetour" title="Retour" aria-label="Retour"><i class="bi bi-arrow-left"></i></button>`;
  barre.innerHTML = `
    <button type="button" class="bouton-menu" id="btnMenu" aria-label="Ouvrir le menu"><i class="bi bi-list"></i></button>
    ${retour}${recherche}
    <div class="topbar-actions">
      <button type="button" class="bouton-theme position-relative" id="btnNotifications" title="Notifications" aria-label="Notifications">
        <i class="bi bi-bell"></i><span class="notif-point d-none" id="pointNotifications"></span>
      </button>
      <button type="button" class="bouton-theme" id="btnBasculerTheme" title="Changer de thème" aria-label="Changer de thème">
        <i class="bi ${estSombre ? 'bi-sun' : 'bi-moon-stars'}"></i>
      </button>
      <a href="${lienCompte}" class="chip-utilisateur" title="Mon profil">
        ${utilisateur.nom ? avatarHtml(utilisateur, 'chip-avatar') : '<span class="avatar-rond chip-avatar"></span>'}
        <span class="chip-texte"><strong>${echapper(nom)}</strong><small>${roleLibelle}</small></span>
      </a>
    </div>`;
  const principal = document.querySelector('.main-content');
  if (principal) principal.prepend(barre); else document.body.prepend(barre);

  document.getElementById('btnBasculerTheme').addEventListener('click', basculerTheme);
  // Menu rétractable (téléphone)
  let voile = document.querySelector('.menu-voile');
  if (!voile) { voile = document.createElement('div'); voile.className = 'menu-voile'; document.body.appendChild(voile); }
  const basculerMenu = (ouvrir) => document.body.classList.toggle('menu-ouvert', ouvrir);
  // PC : le menu se réduit aux icônes (état mémorisé). Téléphone : tiroir.
  const ecranPC = window.matchMedia('(min-width: 769px)');
  try { if (localStorage.getItem('menuReduit') === '1') document.body.classList.add('menu-reduit'); } catch (e) {}
  document.getElementById('btnMenu').addEventListener('click', () => {
    if (ecranPC.matches) {
      const reduit = document.body.classList.toggle('menu-reduit');
      try { localStorage.setItem('menuReduit', reduit ? '1' : '0'); } catch (e) {}
    } else {
      basculerMenu(!document.body.classList.contains('menu-ouvert'));
    }
  });
  voile.addEventListener('click', () => basculerMenu(false));
  document.querySelectorAll('.sidebar .sidebar-link').forEach(a => a.addEventListener('click', () => basculerMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') basculerMenu(false); });
  const btnRetour = document.getElementById('btnRetour');
  if (btnRetour) btnRetour.addEventListener('click', () => {
    if (document.referrer && new URL(document.referrer).origin === location.origin) history.back();
    else location.href = estAdmin ? '/admin.html' : '/dashboard.html';
  });
  const champHaut = barre.querySelector('.topbar-recherche input');
  const rechUrl = new URLSearchParams(location.search).get('recherche');
  if (champHaut && rechUrl && location.pathname.endsWith('catalogue.html')) champHaut.value = rechUrl;
}

async function initSidebar(pageActive, options = {}) {
  const conteneur = document.getElementById('sidebar');
  if (!conteneur) return;

  const utilisateur = getUtilisateur();
  const estAdmin = utilisateur && utilisateur.role === 'admin';

  conteneur.innerHTML = rendreSidebar(pageActive, estAdmin);

  document.getElementById('btnDeconnexionSidebar').addEventListener('click', async (e) => {
    e.preventDefault();
    const choix = await alerteSweet({
      icon: 'question', title: 'Se déconnecter ?', text: 'Vous devrez vous reconnecter pour accéder à votre espace.',
      showCancelButton: true, confirmButtonText: 'Oui, me déconnecter', cancelButtonText: 'Rester connecté', reverseButtons: true
    });
    if (!choix.isConfirmed) return;
    localStorage.removeItem('token');
    localStorage.removeItem('utilisateur');
    await alerteSweet({ icon: 'success', title: 'À bientôt !', text: 'Vous êtes déconnecté.', timer: 1300, timerProgressBar: true, showConfirmButton: false });
    window.location.href = '/login.html';
  });

  initBarreHaut(pageActive, estAdmin);
  initNotifications();
  // On relit toujours la photo de profil dans la base : elle peut avoir changé depuis la dernière connexion
  if (utilisateur) {
    apiFetch('/auth/profil').then(p => {
      const nouvelle = p.photo_profil || null;
      const changee = (utilisateur.photo_profil || null) !== nouvelle;
      utilisateur.photo_profil = nouvelle;
      utilisateur.sexe = p.sexe || utilisateur.sexe;
      localStorage.setItem('utilisateur', JSON.stringify(utilisateur));
      if (changee) { const ancien = document.querySelector('.topbar .chip-avatar'); if (ancien) ancien.outerHTML = avatarHtml(utilisateur, 'chip-avatar'); }
    }).catch(() => {});
  }

  if (options.chargerBadgeMessages !== false) {
    rafraichirCompteurs();
    // Nouveau message reçu (hors page Messagerie) : on met à jour la pastille du menu
    getSocket().then(socket => {
      if (!socket) return;
      socket.on('nouveau_message', (m) => {
        if (m.id_destinataire !== utilisateur.id_utilisateur) return;
        rafraichirCompteurs();
        // petite alerte si on n'est pas déjà sur la page de messages
        if (pageActive !== 'messagerie') toast('Nouveau message reçu', 'info');
      });
    });
  }
}

// Pastille « messages non lus » du menu
async function rafraichirCompteurs() {
  try {
    const { nb_non_lus } = await apiFetch('/messages/non-lus/compte');
    const maj = (id, nb) => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.textContent = nb > 99 ? '99+' : nb;
      badge.classList.toggle('d-none', !(nb > 0));
    };
    maj('sidebarBadgeMessages', nb_non_lus);
  } catch (err) {
    console.warn('Pastille messages : ' + (err && err.message ? err.message : err));
  }
}

// Protège une page : redirige vers la connexion si non connecté,
// ou vers le tableau de bord si le rôle ne correspond pas (ex. page admin visitée par un étudiant).
function exigerConnexion(roleRequis) {
  const utilisateur = getUtilisateur();
  if (!getToken() || !utilisateur) {
    window.location.href = '/login.html';
    return false;
  }
  const accueil = { admin: '/admin.html', scolarite: '/scolarite.html' }[utilisateur.role] || '/dashboard.html';
  // Page réservée à un rôle : on renvoie les autres vers leur propre espace.
  if (roleRequis && utilisateur.role !== roleRequis) {
    window.location.href = accueil;
    return false;
  }
  // Le personnel de la scolarité n'a accès qu'à son espace
  if (!roleRequis && utilisateur.role === 'scolarite') {
    window.location.href = accueil;
    return false;
  }
  return true;
}


// Camembert SVG réutilisable (admin + tableau de bord). donnees = [{label, valeur, classe: 'c1'..'c6'}]
// Graphique en camembert (disque plein) + légende. Le nom « donut » est conservé pour les pages existantes.
function donut(idZone, donnees, libelleCentre) {
  const zone = document.getElementById(idZone);
  const total = donnees.reduce((a, d) => a + d.valeur, 0);
  if (!total) { zone.innerHTML = '<p class="text-muted small mb-0"><i class="bi bi-inbox me-1"></i>Pas encore de données.</p>'; return; }
  const R = 60, CX = 66, CY = 66;
  const present = donnees.filter(d => d.valeur > 0);
  let angle = -Math.PI / 2;
  const parts = present.map(d => {
    const titre = `<title>${echapper(d.label)} : ${d.valeur} (${Math.round(d.valeur / total * 100)}%)</title>`;
    if (present.length === 1) return `<circle class="part ${d.classe}" cx="${CX}" cy="${CY}" r="${R}">${titre}</circle>`;
    const fin = angle + (d.valeur / total) * 2 * Math.PI;
    const x1 = CX + R * Math.cos(angle), y1 = CY + R * Math.sin(angle);
    const x2 = CX + R * Math.cos(fin), y2 = CY + R * Math.sin(fin);
    const grand = fin - angle > Math.PI ? 1 : 0;
    angle = fin;
    return `<path class="part ${d.classe}" d="M${CX} ${CY} L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 ${grand} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z">${titre}</path>`;
  }).join('');
  const legende = donnees.map(d => `<li><span class="pastille ${d.classe}"></span>${echapper(d.label)}<span class="val">${d.valeur}</span><span class="pct">${Math.round(d.valeur / total * 100)}%</span></li>`).join('');
  zone.innerHTML = `<div class="donut-zone">
    <svg class="camembert" viewBox="0 0 132 132" role="img" aria-label="${echapper(libelleCentre)} : ${total}">${parts}</svg>
    <ul class="legende">${legende}<li class="legende-total"><strong>Total</strong><span class="val">${total}</span><span class="pct">${echapper(libelleCentre)}</span></li></ul></div>`;
}


// Date + heure lisibles : « 3 oct. 2026 à 14:32 » (l'heure est omise si elle vaut exactement 00:00, ex. anciennes données)
function dateHeure(d) {
  if (!d) return '-';
  const dt = new Date(d);
  if (isNaN(dt)) return '-';
  const jour = dt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  if (dt.getHours() === 0 && dt.getMinutes() === 0) return jour;
  return `${jour} à ${dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}




// Réduit une photo (ex. 8 Mo prise au téléphone) avant l'envoi : max 1200 px, JPEG. Renvoie le fichier d'origine si la réduction échoue.
async function reduireImage(fichier, tailleMax = 1200, qualite = 0.82) {
  try {
    if (!fichier || !/^image\/(jpeg|png|webp)$/.test(fichier.type)) return fichier;
    const url = URL.createObjectURL(fichier);
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const ratio = Math.min(1, tailleMax / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * ratio); c.height = Math.round(img.height * ratio);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', qualite));
    if (!blob || blob.size >= fichier.size) return fichier.size > 5 * 1024 * 1024 && blob ? new File([blob], 'image.jpg', { type: 'image/jpeg' }) : fichier;
    return new File([blob], (fichier.name || 'image').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { return fichier; }
}
