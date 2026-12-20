/* Réglages de connexion à Supabase (Project Settings > API).
   Laisser url vide = mode démonstration (données fictives, rien n'est envoyé). */
window.CONFIG = {
  url: 'https://zehkzknutdtuqfsimtqz.supabase.co',          // projet « Smart-tribu-projects » (eu-central-2)
  cle: 'sb_publishable_OzrMYQ3Ie4HUhvQZsOjSwQ_BjnHpS_T',    // clé PUBLIQUE (jamais la clé secret / service_role !)
  // Les clients se connectent avec leur numéro ; il est traduit en adresse interne (aucun email n'est envoyé).
  modeleEmailClient: 'client{tel}@smarttribu.app',
  whatsappArchitecte: '+237699635969',
  // Profil de l'architecte (visible par les clients et par l'architecte)
  architecte: { nom: 'Hermann Churcky', titre: 'Architecte designer · Smart Tribu', tel: '+237699635969', email: 'contact@smarttribu.com',
                adresse: 'Makepe, Douala', twitter: 'churckyhermann', instagram: 'https://www.instagram.com/smarttribu/', photo: 'architecte.jpg' },
  // Paiement Orange Money : le bouton compose ce code USSD (transfert) ; le client valide avec son code secret.
  numeroOrangeMoney: '+237699635969',
  // MTN MoMo : code de transfert pré-rempli vers ce numéro (à vérifier une fois sur un vrai téléphone)
  numeroMomo: '+237683183338',
  ussdMomo: '*126*1*1*{numero}*{montant}#',
  // Virement bancaire (RIB affiché aux clients)
  rib: { banque: 'Afriland First Bank', agence: 'Agence Makepe, Douala', titulaire: 'TCHOKOAYEU DJIETCHEU HERMAN',
         iban: 'CM21 10005 00059 09611351051 10', codeBanque: '10005', guichet: '00059', compte: '09611351051', cle: '10', swift: 'CCEICMCX' },
  ussdOrangeMoney: '#150*1*1*{numero}*{montant}#'   // a verifier une fois avec un petit montant
};
