// L'identité de l'établissement affichée sur son site public. Tout ce qui est propre à une université est ici :
// remplacer ces valeurs (et les photos de public/campus/) suffit à l'adapter.
// Les filières reprennent celles de scripts/demo-data.py ; elles ne sont pas lues depuis l'application.

export const UNIVERSITY = {
  name: 'Université de Démonstration',
  initials: 'UD',
  motto: 'Sciences, technologies et gestion',
};

export const FACULTIES = [
  {
    name: 'Faculté des Sciences',
    programmes: [
      {
        name: 'Génie logiciel', degrees: 'Licence · Master',
        text: 'Concevoir, construire et livrer des applications, en équipe.',
        subjects: ['Algorithmique', 'Bases de données', 'Systèmes distribués', 'Sécurité des applications'],
      },
      {
        name: 'Réseaux et télécommunications', degrees: 'Licence',
        text: 'Faire fonctionner les réseaux qui relient les personnes et les machines.',
        subjects: [],
      },
    ],
  },
  {
    name: 'Faculté des Sciences économiques et de gestion',
    programmes: [
      {
        name: 'Gestion des entreprises', degrees: 'Licence',
        text: 'Lire les comptes, comprendre les marchés, conduire une organisation.',
        subjects: ['Comptabilité générale', 'Microéconomie'],
      },
    ],
  },
];

// Photos d'illustration, redimensionnées. Licence CC BY-SA 4.0 : l'auteur doit rester cité.
export const PHOTO_CREDITS = [
  { author: 'Jesugbog0', url: 'https://commons.wikimedia.org/wiki/File:Winner_of_the_Scavenger_hunt.jpg' },
  { author: 'Jesugbog0', url: 'https://commons.wikimedia.org/wiki/File:WikiClub_LASU_members_during_scavenger_hunt.jpg' },
  { author: 'Abiolakintrunde', url: 'https://commons.wikimedia.org/wiki/File:Wikimedia_Fan_Club_members,_University_of_Ibadan.jpg' },
  { author: 'Abzeerash001', url: 'https://commons.wikimedia.org/wiki/File:Wiki_Loves_SDGs_Campus_Tour_2.0,_Gombe_State_University_Edition_02.jpg' },
];
