export const ROOM_LAYOUTS = Object.freeze({
  classroom: 'Classroom',
  'computer-lab': 'Computer lab',
  'faculty-office': 'Faculty office',
  'science-lab': 'Science lab',
  library: 'Library',
  'meeting-room': 'Meeting room',
  empty: 'Empty room',
});

export function isModeledClassroom(id) {
  return /^rm-[1-4](?:0[1-9]|1[0-4])$/.test(id);
}
