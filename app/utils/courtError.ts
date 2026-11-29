/** Traduit une erreur Supabase/SQL en message affichable à la Cour */
export function courtError(err: any, fallback = "La Cour n'a pu enregistrer votre geste."): string {
  const msg = String(err?.message ?? err ?? '')
  if (msg.includes('trop_rapide')) return 'Doucement, cher noble : laissez respirer la conversation.'
  if (msg.includes('row-level security')) return "Ce cercle vous est fermé."
  if (msg.includes('NAME_TAKEN')) return 'Ce nom est déjà porté par un autre membre de la Cour.'
  if (msg.includes('INVALID_VALUE') || msg.includes('check constraint')) return 'Le texte est vide ou trop long.'
  return fallback
}
