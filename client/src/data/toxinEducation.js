// Educational references reviewed for this module:
// https://www.aspca.org/pet-care/aspca-poison-control/people-foods-avoid-feeding-your-pets
// https://www.fda.gov/animal-veterinary/animal-health-literacy/potentially-dangerous-items-your-pet
// https://www.fda.gov/consumers/consumer-updates/paws-xylitol-its-dangerous-dogs
// https://www.vet.cornell.edu/departments-centers-and-institutes/riney-canine-health-center/canine-health-information/grape-and-raisin-toxicity
// These are examples, NOT a comprehensive poison database or a risk calculator.
export const safetyReferences = [
  { name: 'ASPCA — People Foods to Avoid', url: 'https://www.aspca.org/pet-care/aspca-poison-control/people-foods-avoid-feeding-your-pets' },
  { name: 'FDA — Potentially Dangerous Items for Pets', url: 'https://www.fda.gov/animal-veterinary/animal-health-literacy/potentially-dangerous-items-your-pet' },
  { name: 'FDA — Xylitol and Dogs', url: 'https://www.fda.gov/consumers/consumer-updates/paws-xylitol-its-dangerous-dogs' },
  { name: 'Cornell Veterinary Medicine — Grapes & Raisins', url: 'https://www.vet.cornell.edu/departments-centers-and-institutes/riney-canine-health-center/canine-health-information/grape-and-raisin-toxicity' },
  { name: 'ASPCA — Toxic & Non-Toxic Plants', url: 'https://www.aspca.org/pet-care/aspca-poison-control/toxic-and-non-toxic-plants' },
  { name: 'FDA — Safe Use of Flea and Tick Products', url: 'https://www.fda.gov/consumers/consumer-updates/safe-use-flea-and-tick-products-pets' },
];

export const safetyHazards = [
  {
    id:'chocolate', name:'Chocolate & Cocoa', category:'Foods & Drinks', pets:['Dog','Cat'],
    summary:'Chocolate contains theobromine and caffeine; darker chocolate and baking cocoa can be especially concentrated.',
    signs:'Vomiting, restlessness, increased thirst, rapid or irregular heartbeat, tremors, or seizures.',
    prevention:'Store chocolate, cocoa powder, brownies, and baked goods in closed cupboards.',
    action:'If your pet ate chocolate, contact a veterinarian promptly; risk depends on the pet, chocolate type, and amount.',
  },
  {
    id:'grapes', name:'Grapes, Raisins & Currants', category:'Foods & Drinks', pets:['Dog'],
    summary:'Grapes and raisins can cause sudden kidney injury in dogs. A reliably safe amount has not been established.',
    signs:'Vomiting, reduced appetite, lethargy, or changes in urination; early signs may be absent.',
    prevention:'Keep fruit bowls, trail mixes, baked goods, and raisin snacks away from dogs.',
    action:'Treat suspected ingestion by a dog as urgent and contact a veterinary professional right away.',
  },
  {
    id:'xylitol', name:'Xylitol (Birch Sugar)', category:'Foods & Drinks', pets:['Dog'],
    summary:'A sweetener in some sugar-free gums, candies, baked foods, nut butters, and dental products.',
    signs:'Weakness, vomiting, unsteadiness, seizures; serious low blood sugar or liver damage may occur.',
    prevention:'Read ingredient labels and never use human toothpaste on your pet.',
    action:'Seek emergency veterinary advice immediately if a dog may have swallowed xylitol.',
  },
  {
    id:'alliums', name:'Onions, Garlic & Chives', category:'Foods & Drinks', pets:['Dog','Cat'],
    summary:'Raw, cooked, dried, and powdered allium vegetables can damage red blood cells.',
    signs:'Vomiting, weakness, pale gums, rapid breathing, or delayed signs of anemia.',
    prevention:'Avoid sharing soups, sauces, seasonings, and scraps containing onion or garlic.',
    action:'Contact a veterinarian if ingestion is suspected, even if symptoms have not appeared.',
  },
  {
    id:'caffeine', name:'Coffee, Tea & Energy Drinks', category:'Foods & Drinks', pets:['Dog','Cat'],
    summary:'Caffeine in drinks, supplements, coffee grounds, and tablets can harm animals.',
    signs:'Agitation, vomiting, rapid heartbeat, tremors, or seizures.',
    prevention:'Secure cups, used grounds, coffee beans, energy supplements, and tablets.',
    action:'Contact a veterinarian promptly after suspected exposure.',
  },
  {
    id:'alcohol', name:'Alcohol & Unbaked Yeast Dough', category:'Foods & Drinks', pets:['Dog','Cat'],
    summary:'Alcohol and fermenting raw bread dough can cause serious illness; dough may also expand in the stomach.',
    signs:'Vomiting, poor coordination, weakness, abdominal swelling, breathing difficulties, or collapse.',
    prevention:'Keep alcoholic drinks, hand sanitizers, and rising dough away from pets.',
    action:'Seek urgent veterinary guidance if exposure is suspected.',
  },
  {
    id:'macadamia', name:'Macadamia Nuts', category:'Foods & Drinks', pets:['Dog'],
    summary:'Macadamia nuts may cause toxic effects in dogs, including weakness and difficulty moving.',
    signs:'Weakness, vomiting, tremors, fever, or reluctance to stand or walk.',
    prevention:'Do not offer nut mixes or baked goods containing macadamias to dogs.',
    action:'Ask a veterinarian for guidance after a possible ingestion.',
  },
  {
    id:'lilies', name:'True Lilies & Daylilies', category:'Plants', pets:['Cat'],
    summary:'Lilium and Hemerocallis plants, their pollen, and even vase water can cause severe kidney injury in cats.',
    signs:'Vomiting, reduced appetite, lethargy, and changes in urination. Symptoms may not appear immediately.',
    prevention:'Do not bring true lilies or daylilies into homes with cats; confirm plant identification.',
    action:'Any suspected exposure in a cat warrants immediate veterinary care, even without symptoms.',
  },
  {
    id:'sago', name:'Sago Palm', category:'Plants', pets:['Dog','Cat'],
    summary:'All parts of sago palm are toxic, particularly the seeds.',
    signs:'Vomiting, lethargy, digestive problems, or liver injury.',
    prevention:'Keep sago palms out of areas accessible to pets.',
    action:'Contact an emergency veterinarian immediately after possible ingestion.',
  },
  {
    id:'azalea', name:'Azaleas & Rhododendrons', category:'Plants', pets:['Dog','Cat'],
    summary:'These flowering shrubs contain substances that can disrupt normal nerve and heart function.',
    signs:'Drooling, vomiting, weakness, low blood pressure, or abnormal heart rhythm.',
    prevention:'Identify garden plants and prevent pets from chewing leaves and flowers.',
    action:'Seek veterinary advice promptly if your pet eats part of the plant.',
  },
  {
    id:'painkillers', name:'Human Pain Relievers', category:'Medicines', pets:['Dog','Cat'],
    summary:'Ibuprofen, acetaminophen/paracetamol, naproxen, and other human medicines may be dangerous; cats are especially sensitive to acetaminophen.',
    signs:'Vomiting, mouth or stomach irritation, weakness, breathing problems, or organ injury.',
    prevention:'Never give human pain medicine without a veterinarian’s explicit direction; secure medicine cabinets.',
    action:'Call a veterinarian urgently if a pet may have swallowed a human medicine. Do not guess doses.',
  },
  {
    id:'other-meds', name:'Prescription & OTC Medicines', category:'Medicines', pets:['Dog','Cat'],
    summary:'Some antidepressants, stimulant medicines, cold products, and other prescriptions can poison pets.',
    signs:'Symptoms depend on the medicine; agitation, weakness, seizures, or changes in breathing may occur.',
    prevention:'Store blister packs, pill organizers, creams, and liquids out of reach.',
    action:'Contact a veterinarian with the product name, strength, and estimated amount if available.',
  },
  {
    id:'rodenticides', name:'Rat & Mouse Poisons', category:'Household', pets:['Dog','Cat'],
    summary:'Rodenticides have different active ingredients and can cause severe bleeding, neurologic problems, or other organ injury.',
    signs:'May be delayed; unusual bleeding, weakness, seizures, or other changes are possible.',
    prevention:'Avoid access to poison baits and dead rodents; use pet-safe pest prevention methods.',
    action:'Seek urgent veterinary care after suspected exposure; take the packaging if safe to do so.',
  },
  {
    id:'cleaners', name:'Household Cleaners & Detergents', category:'Household', pets:['Dog','Cat'],
    summary:'Some concentrated cleaners and disinfectants can irritate or burn the mouth, skin, eyes, or airways.',
    signs:'Drooling, coughing, vomiting, skin irritation, or breathing difficulty.',
    prevention:'Keep products in original containers, ventilate use areas, and let surfaces dry before pet access.',
    action:'Remove pets from exposure safely and contact a veterinarian for product-specific advice.',
  },
  {
    id:'antifreeze', name:'Antifreeze (Ethylene Glycol)', category:'Household', pets:['Dog','Cat'],
    summary:'Certain automotive antifreeze products can cause life-threatening kidney damage.',
    signs:'Early drunken appearance, vomiting, weakness; severe kidney injury can follow.',
    prevention:'Clean vehicle-fluid spills promptly and store automotive products securely.',
    action:'Possible ingestion is a veterinary emergency. Seek treatment immediately.',
  },
  {
    id:'insecticides', name:'Insecticides & Flea Products', category:'Household', pets:['Dog','Cat'],
    summary:'Some insecticides and dog-only flea treatments can be harmful to cats or animals exposed to the wrong formulation.',
    signs:'Drooling, muscle twitching, shaking, vomiting, or seizures, depending on product.',
    prevention:'Use only products specifically labeled for the pet’s species and weight and follow the package label.',
    action:'Contact a veterinarian promptly after an application mistake or suspected exposure.',
  },
];
