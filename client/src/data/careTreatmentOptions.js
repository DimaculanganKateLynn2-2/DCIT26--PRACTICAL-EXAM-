// Examples for recording veterinary-administered products, not treatment recommendations.
// Exact formulations/brands and vaccine schedules must be verified with a veterinarian.
const dogVaccines = [
  'Rabies vaccine (dog)',
  'DHPP / DAPP combination vaccine (distemper, adenovirus, parvovirus, parainfluenza)',
  'Leptospirosis vaccine (dog)',
  'Bordetella / kennel cough vaccine',
  'Canine influenza vaccine',
];
const catVaccines = [
  'Rabies vaccine (cat)',
  'FVRCP combination vaccine (panleukopenia, herpesvirus, calicivirus)',
  'FeLV / feline leukemia virus vaccine',
];
const dewormingTreatments = [
  'Pyrantel pamoate',
  'Fenbendazole',
  'Praziquantel',
  'Pyrantel pamoate + praziquantel combination',
];

export function treatmentOptions(type, species) {
  if (type === 'Deworming') return dewormingTreatments;
  if (type !== 'Vaccination') return [];
  if (String(species).toLowerCase() === 'dog') return dogVaccines;
  if (String(species).toLowerCase() === 'cat') return catVaccines;
  return [];
}

export function treatmentChoice(name, options) {
  return !name ? '' : options.includes(name) ? name : '__other__';
}
