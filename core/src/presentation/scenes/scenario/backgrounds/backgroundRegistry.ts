import type { VectorBackground } from '../../../../domain/scenario/BackgroundSource.ts';
import { ancientEgypt } from './ancient-egypt.tsx';
import { ancientRome } from './ancient-rome.tsx';
import { archiveRoom } from './archive-room.tsx';
import { arcade } from './arcade.tsx';
import { bathroom } from './bathroom.tsx';
import { bolognaSquare } from './bologna-square.tsx';
import { bolognaStreet } from './bologna-street.tsx';
import { busInterior } from './bus-interior.tsx';
import { busStop } from './bus-stop.tsx';
import { cave } from './cave.tsx';
import { cityNight } from './city-night.tsx';
import { classroom } from './classroom.tsx';
import { conventHall } from './convent-hall.tsx';
import { cyberCity } from './cyber-city.tsx';
import { ditchLane } from './ditch-lane.tsx';
import { field } from './field.tsx';
import { fieldPair } from './field-pair.tsx';
import { fieldPlots } from './field-plots.tsx';
import { fiftiesDiner } from './fifties-diner.tsx';
import { grainShed } from './grain-shed.tsx';
import { graveyard } from './graveyard.tsx';
import { hauntedHouse } from './haunted-house.tsx';
import { kitchen } from './kitchen.tsx';
import { lab } from './lab.tsx';
import { medievalCastle } from './medieval-castle.tsx';
import { nightSky } from './night-sky.tsx';
import { medievalHouse } from './medieval-house.tsx';
import { medievalStudy } from './medieval-study.tsx';
import { medievalWorkshop } from './medieval-workshop.tsx';
import { office } from './office.tsx';
import { pirateShip } from './pirate-ship.tsx';
import { playBakery } from './play-bakery.tsx';
import { room } from './room.tsx';
import { spaceStation } from './space-station.tsx';
import { sportsCourt } from './sports-court.tsx';
import { stadiumStands } from './stadium-stands.tsx';
import { street } from './street.tsx';
import { townSquare } from './town-square.tsx';
import { tvStudio } from './tv-studio.tsx';
import type { ColorsOf, VectorBackgroundModel } from './VectorBackgroundModel.ts';
import { victorianStreet } from './victorian-street.tsx';
import { village } from './village.tsx';
import { wellCourtyard } from './well-courtyard.tsx';
import { workshopSchool } from './workshop-school.tsx';

/**
 * The vector backgrounds by name: every name of the domain list has its drawing, and each drawing reads exactly the
 * colors of its own palette.
 */
export const backgroundRegistry: { readonly [B in VectorBackground]: VectorBackgroundModel<ColorsOf<B>> } = {
  room,
  street,
  field,
  'night-sky': nightSky,
  lab,
  village,
  cave,
  'ancient-egypt': ancientEgypt,
  'ancient-rome': ancientRome,
  'medieval-castle': medievalCastle,
  'pirate-ship': pirateShip,
  'victorian-street': victorianStreet,
  'fifties-diner': fiftiesDiner,
  classroom,
  office,
  'city-night': cityNight,
  'space-station': spaceStation,
  'cyber-city': cyberCity,
  graveyard,
  'haunted-house': hauntedHouse,
  kitchen,
  bathroom,
  'bus-interior': busInterior,
  'bus-stop': busStop,
  'town-square': townSquare,
  'sports-court': sportsCourt,
  'stadium-stands': stadiumStands,
  'tv-studio': tvStudio,
  arcade,
  'bologna-street': bolognaStreet,
  'medieval-house': medievalHouse,
  'medieval-workshop': medievalWorkshop,
  'medieval-study': medievalStudy,
  'bologna-square': bolognaSquare,
  'workshop-school': workshopSchool,
  'well-courtyard': wellCourtyard,
  'ditch-lane': ditchLane,
  'convent-hall': conventHall,
  'field-plots': fieldPlots,
  'field-pair': fieldPair,
  'grain-shed': grainShed,
  'archive-room': archiveRoom,
  'play-bakery': playBakery,
};
