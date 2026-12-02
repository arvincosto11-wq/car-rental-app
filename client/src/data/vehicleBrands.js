// Vehicle brands and models common on US roads, used to power the
// Brand/Model suggestions on the admin Add Vehicle form and on the
// consignor's registration and inspection forms. Each model carries its own
// category so picking a model can auto-fill the Category field (which stays
// editable in case a model isn't listed here or the guess is wrong).
//
// Not exhaustive, and it does not need to be: the Brand and Model fields are
// autocompletes, not dropdowns, so anything typed is saved exactly as typed.
// This list only decides what gets offered while somebody types.
//
// Categories are fixed by the Car model's enum (Sedan, SUV, Hatchback, Van,
// Truck, Coupe, Motorcycle), so a pickup is a Truck and a minivan is a Van —
// the words a renter sees on the site, not the words a dealer would use.

export const VEHICLE_DATA = {
  Toyota: [
    { model: 'Corolla', category: 'Sedan' },
    { model: 'Camry', category: 'Sedan' },
    { model: 'Prius', category: 'Hatchback' },
    { model: 'Corolla Hatchback', category: 'Hatchback' },
    { model: 'Corolla Cross', category: 'SUV' },
    { model: 'RAV4', category: 'SUV' },
    { model: 'Highlander', category: 'SUV' },
    { model: '4Runner', category: 'SUV' },
    { model: 'Sequoia', category: 'SUV' },
    { model: 'Land Cruiser', category: 'SUV' },
    { model: 'Sienna', category: 'Van' },
    { model: 'Tacoma', category: 'Truck' },
    { model: 'Tundra', category: 'Truck' },
    { model: 'GR86', category: 'Coupe' },
  ],
  Ford: [
    { model: 'Escape', category: 'SUV' },
    { model: 'Bronco', category: 'SUV' },
    { model: 'Bronco Sport', category: 'SUV' },
    { model: 'Edge', category: 'SUV' },
    { model: 'Explorer', category: 'SUV' },
    { model: 'Expedition', category: 'SUV' },
    { model: 'Mustang Mach-E', category: 'SUV' },
    { model: 'F-150', category: 'Truck' },
    { model: 'F-250', category: 'Truck' },
    { model: 'Ranger', category: 'Truck' },
    { model: 'Maverick', category: 'Truck' },
    { model: 'Transit', category: 'Van' },
    { model: 'Mustang', category: 'Coupe' },
  ],
  Chevrolet: [
    { model: 'Malibu', category: 'Sedan' },
    { model: 'Trax', category: 'SUV' },
    { model: 'Trailblazer', category: 'SUV' },
    { model: 'Equinox', category: 'SUV' },
    { model: 'Blazer', category: 'SUV' },
    { model: 'Traverse', category: 'SUV' },
    { model: 'Tahoe', category: 'SUV' },
    { model: 'Suburban', category: 'SUV' },
    { model: 'Silverado 1500', category: 'Truck' },
    { model: 'Colorado', category: 'Truck' },
    { model: 'Express', category: 'Van' },
    { model: 'Camaro', category: 'Coupe' },
    { model: 'Corvette', category: 'Coupe' },
  ],
  Honda: [
    { model: 'Civic', category: 'Sedan' },
    { model: 'Accord', category: 'Sedan' },
    { model: 'Civic Hatchback', category: 'Hatchback' },
    { model: 'HR-V', category: 'SUV' },
    { model: 'CR-V', category: 'SUV' },
    { model: 'Passport', category: 'SUV' },
    { model: 'Pilot', category: 'SUV' },
    { model: 'Odyssey', category: 'Van' },
    { model: 'Ridgeline', category: 'Truck' },
  ],
  Nissan: [
    { model: 'Versa', category: 'Sedan' },
    { model: 'Sentra', category: 'Sedan' },
    { model: 'Altima', category: 'Sedan' },
    { model: 'Kicks', category: 'SUV' },
    { model: 'Rogue', category: 'SUV' },
    { model: 'Murano', category: 'SUV' },
    { model: 'Pathfinder', category: 'SUV' },
    { model: 'Armada', category: 'SUV' },
    { model: 'Frontier', category: 'Truck' },
    { model: 'Titan', category: 'Truck' },
    { model: 'Z', category: 'Coupe' },
  ],
  Jeep: [
    { model: 'Renegade', category: 'SUV' },
    { model: 'Compass', category: 'SUV' },
    { model: 'Cherokee', category: 'SUV' },
    { model: 'Grand Cherokee', category: 'SUV' },
    { model: 'Wrangler', category: 'SUV' },
    { model: 'Wagoneer', category: 'SUV' },
    { model: 'Gladiator', category: 'Truck' },
  ],
  Hyundai: [
    { model: 'Elantra', category: 'Sedan' },
    { model: 'Sonata', category: 'Sedan' },
    { model: 'Venue', category: 'SUV' },
    { model: 'Kona', category: 'SUV' },
    { model: 'Tucson', category: 'SUV' },
    { model: 'Santa Fe', category: 'SUV' },
    { model: 'Palisade', category: 'SUV' },
    { model: 'Ioniq 5', category: 'SUV' },
    { model: 'Santa Cruz', category: 'Truck' },
  ],
  Kia: [
    { model: 'Forte', category: 'Sedan' },
    { model: 'K5', category: 'Sedan' },
    { model: 'Rio', category: 'Sedan' },
    { model: 'Soul', category: 'Hatchback' },
    { model: 'Seltos', category: 'SUV' },
    { model: 'Sportage', category: 'SUV' },
    { model: 'Sorento', category: 'SUV' },
    { model: 'Telluride', category: 'SUV' },
    { model: 'EV6', category: 'SUV' },
    { model: 'Carnival', category: 'Van' },
  ],
  Subaru: [
    { model: 'Legacy', category: 'Sedan' },
    { model: 'Impreza', category: 'Hatchback' },
    { model: 'Crosstrek', category: 'SUV' },
    { model: 'Forester', category: 'SUV' },
    { model: 'Outback', category: 'SUV' },
    { model: 'Ascent', category: 'SUV' },
    { model: 'BRZ', category: 'Coupe' },
  ],
  Ram: [
    { model: '1500', category: 'Truck' },
    { model: '2500', category: 'Truck' },
    { model: '3500', category: 'Truck' },
    { model: 'ProMaster', category: 'Van' },
    { model: 'ProMaster City', category: 'Van' },
  ],
  GMC: [
    { model: 'Terrain', category: 'SUV' },
    { model: 'Acadia', category: 'SUV' },
    { model: 'Yukon', category: 'SUV' },
    { model: 'Yukon XL', category: 'SUV' },
    { model: 'Sierra 1500', category: 'Truck' },
    { model: 'Canyon', category: 'Truck' },
    { model: 'Savana', category: 'Van' },
  ],
  Volkswagen: [
    { model: 'Jetta', category: 'Sedan' },
    { model: 'Passat', category: 'Sedan' },
    { model: 'Golf GTI', category: 'Hatchback' },
    { model: 'Taos', category: 'SUV' },
    { model: 'Tiguan', category: 'SUV' },
    { model: 'Atlas', category: 'SUV' },
    { model: 'Atlas Cross Sport', category: 'SUV' },
    { model: 'ID.4', category: 'SUV' },
  ],
  Mazda: [
    { model: 'Mazda3', category: 'Sedan' },
    { model: 'Mazda3 Hatchback', category: 'Hatchback' },
    { model: 'CX-30', category: 'SUV' },
    { model: 'CX-5', category: 'SUV' },
    { model: 'CX-50', category: 'SUV' },
    { model: 'CX-90', category: 'SUV' },
    { model: 'MX-5 Miata', category: 'Coupe' },
  ],
  Tesla: [
    { model: 'Model 3', category: 'Sedan' },
    { model: 'Model S', category: 'Sedan' },
    { model: 'Model Y', category: 'SUV' },
    { model: 'Model X', category: 'SUV' },
    { model: 'Cybertruck', category: 'Truck' },
  ],
  Dodge: [
    { model: 'Charger', category: 'Sedan' },
    { model: 'Hornet', category: 'SUV' },
    { model: 'Durango', category: 'SUV' },
    { model: 'Challenger', category: 'Coupe' },
  ],
  Chrysler: [
    { model: '300', category: 'Sedan' },
    { model: 'Pacifica', category: 'Van' },
    { model: 'Voyager', category: 'Van' },
  ],
  Buick: [
    { model: 'Encore GX', category: 'SUV' },
    { model: 'Envista', category: 'SUV' },
    { model: 'Envision', category: 'SUV' },
    { model: 'Enclave', category: 'SUV' },
  ],
  Lexus: [
    { model: 'IS', category: 'Sedan' },
    { model: 'ES', category: 'Sedan' },
    { model: 'UX', category: 'SUV' },
    { model: 'NX', category: 'SUV' },
    { model: 'RX', category: 'SUV' },
    { model: 'TX', category: 'SUV' },
    { model: 'GX', category: 'SUV' },
    { model: 'LX', category: 'SUV' },
  ],
  BMW: [
    { model: '3 Series', category: 'Sedan' },
    { model: '5 Series', category: 'Sedan' },
    { model: 'X1', category: 'SUV' },
    { model: 'X3', category: 'SUV' },
    { model: 'X5', category: 'SUV' },
    { model: 'X7', category: 'SUV' },
    { model: '4 Series', category: 'Coupe' },
  ],
  'Mercedes-Benz': [
    { model: 'C-Class', category: 'Sedan' },
    { model: 'E-Class', category: 'Sedan' },
    { model: 'GLA', category: 'SUV' },
    { model: 'GLB', category: 'SUV' },
    { model: 'GLC', category: 'SUV' },
    { model: 'GLE', category: 'SUV' },
    { model: 'Sprinter', category: 'Van' },
  ],
  Audi: [
    { model: 'A3', category: 'Sedan' },
    { model: 'A4', category: 'Sedan' },
    { model: 'A6', category: 'Sedan' },
    { model: 'Q3', category: 'SUV' },
    { model: 'Q5', category: 'SUV' },
    { model: 'Q7', category: 'SUV' },
  ],
  Mitsubishi: [
    { model: 'Mirage', category: 'Hatchback' },
    { model: 'Mirage G4', category: 'Sedan' },
    { model: 'Outlander', category: 'SUV' },
    { model: 'Outlander Sport', category: 'SUV' },
    { model: 'Eclipse Cross', category: 'SUV' },
  ],
  Volvo: [
    { model: 'XC40', category: 'SUV' },
    { model: 'XC60', category: 'SUV' },
    { model: 'XC90', category: 'SUV' },
  ],

  // Motorcycle-only brands. Honda, Suzuki and BMW make both and are added
  // to their car entries further down.
  'Harley-Davidson': [
    { model: 'Street Glide', category: 'Motorcycle' },
    { model: 'Road Glide', category: 'Motorcycle' },
    { model: 'Road King', category: 'Motorcycle' },
    { model: 'Heritage Classic', category: 'Motorcycle' },
    { model: 'Fat Boy', category: 'Motorcycle' },
    { model: 'Softail Standard', category: 'Motorcycle' },
    { model: 'Sportster S', category: 'Motorcycle' },
    { model: 'Nightster', category: 'Motorcycle' },
    { model: 'Pan America', category: 'Motorcycle' },
  ],
  Yamaha: [
    { model: 'MT-03', category: 'Motorcycle' },
    { model: 'MT-07', category: 'Motorcycle' },
    { model: 'MT-09', category: 'Motorcycle' },
    { model: 'YZF-R3', category: 'Motorcycle' },
    { model: 'YZF-R7', category: 'Motorcycle' },
    { model: 'Tenere 700', category: 'Motorcycle' },
    { model: 'Bolt', category: 'Motorcycle' },
    { model: 'V Star 250', category: 'Motorcycle' },
    { model: 'XMAX', category: 'Motorcycle' },
  ],
  Kawasaki: [
    { model: 'Ninja 400', category: 'Motorcycle' },
    { model: 'Ninja 650', category: 'Motorcycle' },
    { model: 'Ninja ZX-6R', category: 'Motorcycle' },
    { model: 'Z650', category: 'Motorcycle' },
    { model: 'Versys 650', category: 'Motorcycle' },
    { model: 'Vulcan S', category: 'Motorcycle' },
    { model: 'KLR650', category: 'Motorcycle' },
  ],
  Indian: [
    { model: 'Scout', category: 'Motorcycle' },
    { model: 'Chief', category: 'Motorcycle' },
    { model: 'Springfield', category: 'Motorcycle' },
    { model: 'Challenger', category: 'Motorcycle' },
    { model: 'Roadmaster', category: 'Motorcycle' },
  ],
  Triumph: [
    { model: 'Bonneville T120', category: 'Motorcycle' },
    { model: 'Speed Twin', category: 'Motorcycle' },
    { model: 'Street Triple', category: 'Motorcycle' },
    { model: 'Tiger 900', category: 'Motorcycle' },
  ],
  Ducati: [
    { model: 'Monster', category: 'Motorcycle' },
    { model: 'Scrambler Icon', category: 'Motorcycle' },
    { model: 'Multistrada V4', category: 'Motorcycle' },
    { model: 'Panigale V2', category: 'Motorcycle' },
  ],
  KTM: [
    { model: '390 Duke', category: 'Motorcycle' },
    { model: '790 Duke', category: 'Motorcycle' },
    { model: '890 Adventure', category: 'Motorcycle' },
    { model: '1290 Super Adventure', category: 'Motorcycle' },
  ],
  'Royal Enfield': [
    { model: 'Classic 350', category: 'Motorcycle' },
    { model: 'Meteor 350', category: 'Motorcycle' },
    { model: 'Himalayan', category: 'Motorcycle' },
    { model: 'INT650', category: 'Motorcycle' },
  ],
  Vespa: [
    { model: 'Primavera 150', category: 'Motorcycle' },
    { model: 'Sprint 150', category: 'Motorcycle' },
    { model: 'GTS 300', category: 'Motorcycle' },
  ],
  Suzuki: [
    { model: 'SV650', category: 'Motorcycle' },
    { model: 'GSX-R600', category: 'Motorcycle' },
    { model: 'GSX-8S', category: 'Motorcycle' },
    { model: 'V-Strom 650', category: 'Motorcycle' },
    { model: 'Boulevard M109R', category: 'Motorcycle' },
    { model: 'Burgman 400', category: 'Motorcycle' },
  ],
};

// Honda and BMW each make cars and motorcycles, so their Model suggestions
// come from one list filtered by which kind of vehicle is being added.
VEHICLE_DATA.Honda.push(
  { model: 'Rebel 500', category: 'Motorcycle' },
  { model: 'Rebel 1100', category: 'Motorcycle' },
  { model: 'CB300R', category: 'Motorcycle' },
  { model: 'CB500X', category: 'Motorcycle' },
  { model: 'CBR600RR', category: 'Motorcycle' },
  { model: 'Africa Twin', category: 'Motorcycle' },
  { model: 'Gold Wing', category: 'Motorcycle' },
  { model: 'Grom', category: 'Motorcycle' },
);

VEHICLE_DATA.BMW.push(
  { model: 'R 1250 GS', category: 'Motorcycle' },
  { model: 'F 850 GS', category: 'Motorcycle' },
  { model: 'S 1000 RR', category: 'Motorcycle' },
  { model: 'R 18', category: 'Motorcycle' },
);

// Fixed by the Car model's category enum — adding one here without adding it
// there would save a vehicle the database refuses.
export const ALL_CATEGORIES = ['Sedan', 'SUV', 'Hatchback', 'Van', 'Truck', 'Coupe', 'Motorcycle'];

// Car body types ordered by roughly how common they are on US roads. SUVs and
// pickups are most of what sells here, and in Arizona a truck is an ordinary
// rental rather than a specialist one — so the order is not the same as the
// sedan-first one this list carried before the move.
export const CAR_CATEGORIES_ORDERED = ['SUV', 'Truck', 'Sedan', 'Van', 'Hatchback', 'Coupe'];

// Brands ordered by roughly their US market share, used for the Brand
// suggestions instead of alphabetical order.
export const CAR_BRAND_ORDER = [
  'Toyota', 'Ford', 'Chevrolet', 'Honda', 'Nissan', 'Jeep',
  'Hyundai', 'Kia', 'Subaru', 'Ram', 'GMC', 'Volkswagen',
  'Mazda', 'Tesla', 'Dodge', 'Chrysler', 'Buick', 'Mitsubishi',
  'Lexus', 'BMW', 'Mercedes-Benz', 'Audi', 'Volvo',
];

export const MOTO_BRAND_ORDER = [
  'Harley-Davidson', 'Honda', 'Yamaha', 'Kawasaki', 'Suzuki', 'Indian',
  'BMW', 'Triumph', 'Ducati', 'KTM', 'Royal Enfield', 'Vespa',
];
