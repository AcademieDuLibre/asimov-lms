import { isSectionOn } from '#src/brands/sections.ts';

// The lecturers' tab goes with the seminar replays: an academy without them
// has no lecturer to list
export const professorTabs = [
  {
    href: '/professors/all',
    id: 'all',
    label: 'professors.navigationTitles.all',
  },
  {
    href: '/professors/teachers',
    id: 'teachers',
    label: 'professors.navigationTitles.teachers',
  },
  {
    href: '/professors/tutorial-creators',
    id: 'tutorial-creators',
    label: 'professors.navigationTitles.tutorialCreators',
  },
  {
    href: '/professors/lecturers',
    id: 'lecturers',
    label: 'professors.navigationTitles.lecturers',
  },
].filter((tab) => tab.id !== 'lecturers' || isSectionOn('lectures'));
