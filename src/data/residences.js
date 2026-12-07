import { assets } from '../config/assets';

// Sample specifications for a fictional development.
export const residences = [
  {
    id: 'one-bedroom',
    index: '01',
    name: 'One Bedroom',
    title: ['The One', 'Bedroom'],
    tagline: 'An intimate retreat above the gardens.',
    description:
      'A considered plan where living, dining and sleeping flow toward the glass. Oak floors, a stone kitchen and a planted terrace make every square metre count.',
    area: 84,
    beds: 1,
    baths: 1,
    terrace: 14,
    levels: 'Levels 03 – 12',
    template: 'oneBed',
    image: assets.residences.oneBed,
    features: ['Floor-to-ceiling glazing', 'Planted terrace', 'Walk-in dressing room', 'Integrated smart home'],
  },
  {
    id: 'two-bedroom',
    index: '02',
    name: 'Two Bedroom',
    title: ['The Two', 'Bedroom'],
    tagline: 'Room to host, room to retreat.',
    description:
      'Two generous suites at opposite ends of the plan give privacy to both. At the centre, a corner living room frames the water from two directions.',
    area: 130,
    beds: 2,
    baths: 2,
    terrace: 20,
    levels: 'Levels 03 – 24',
    template: 'twoBed',
    image: assets.residences.twoBed,
    features: ['Corner living room', 'Two ensuite bedrooms', 'Chef’s kitchen', 'Deep terrace'],
  },
  {
    id: 'three-bedroom',
    index: '03',
    name: 'Three Bedroom',
    title: ['The Three', 'Bedroom'],
    tagline: 'Generous family living, framed by the sea.',
    description:
      'A dual-aspect home with a separate study, a principal suite with dressing room, and a dining room designed for long evenings with the horizon.',
    area: 214,
    beds: 3,
    baths: 3,
    terrace: 38,
    levels: 'Levels 13 – 34',
    template: 'threeBed',
    image: assets.residences.threeBed,
    features: ['Triple aspect', 'Principal suite with dressing room', 'Private study', '3.4 m ceilings'],
  },
  {
    id: 'penthouse',
    index: '04',
    name: 'Penthouse',
    title: ['The', 'Penthouse'],
    tagline: 'A full floor at the top of the tower.',
    description:
      'Private lift arrival, a double-height grand salon and a wraparound terrace that follows the sun from morning to night. Only four will ever exist.',
    area: 436,
    beds: 4,
    baths: 5,
    terrace: 160,
    levels: 'Levels 35 – 38',
    template: 'penthouse',
    image: assets.residences.penthouse,
    features: ['Private lift lobby', 'Double-height salon', 'Wraparound terrace', 'Library and media room'],
  },
];

export const residenceOptions = residences.map((r) => r.name);
